package com.lawinomeet.user.service;

import com.lawinomeet.user.dto.*;
import com.lawinomeet.user.entity.*;
import com.lawinomeet.user.exception.ApiException;
import com.lawinomeet.user.repository.WalletRepository;
import com.lawinomeet.user.repository.WalletTransactionRepository;
import com.lawinomeet.user.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class WalletService {

    private static final String PLATFORM_FEE_ACCOUNT = "LAWinoMeet-PLATFORM-FEES";
    private static final String PLATFORM_GST_ACCOUNT = "LAWinoMeet-PLATFORM-GST";

    private final WalletRepository walletRepository;
    private final WalletTransactionRepository transactionRepository;
    private final PlatformSettingsService platformSettingsService;

    @Transactional
    public Wallet getOrCreateWalletEntity(String userPublicId, String username, String role) {
        return walletRepository.findByUserPublicId(userPublicId)
                .orElseGet(() -> {
                    Wallet newWallet = Wallet.builder()
                            .publicId(UUID.randomUUID().toString())
                            .userPublicId(userPublicId)
                            .username(username != null ? username : "user")
                            .userRole(role != null ? role : "CLIENT")
                            .balance(BigDecimal.ZERO)
                            .escrowBalance(BigDecimal.ZERO)
                            .currency("INR")
                            .build();
                    Wallet saved = walletRepository.save(newWallet);
                    log.info("Initialized wallet for user {} ({}) with opening balance ₹0.00",
                            username, userPublicId);
                    return saved;
                });
    }

    @Transactional
    public WalletResponse getMyWallet(UserPrincipal principal) {
        Wallet wallet = getOrCreateWalletEntity(principal.getPublicId(), principal.getUsername(), principal.getRole());
        List<WalletTransaction> transactions = transactionRepository.findByUserPublicIdOrderByCreatedAtDesc(principal.getPublicId());
        List<WalletTransactionResponse> txDtos = transactions.stream()
                .map(WalletTransactionResponse::fromEntity)
                .toList();
        return WalletResponse.fromEntity(wallet, txDtos);
    }

    @Transactional
    public WalletResponse addFunds(UserPrincipal principal, AddFundsRequest request) {
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException("Deposit amount must be greater than zero.", HttpStatus.BAD_REQUEST, "INVALID_AMOUNT");
        }

        Wallet wallet = walletRepository.findByUserPublicIdForUpdate(principal.getPublicId())
                .orElseGet(() -> getOrCreateWalletEntity(principal.getPublicId(), principal.getUsername(), principal.getRole()));

        BigDecimal newBalance = wallet.getBalance().add(request.getAmount());
        wallet.setBalance(newBalance);
        Wallet saved = walletRepository.save(wallet);

        String ref = request.getTransactionReference() != null && !request.getTransactionReference().isBlank()
                ? request.getTransactionReference()
                : "DEP-" + UUID.randomUUID().toString().substring(0, 10).toUpperCase();

        WalletTransaction tx = WalletTransaction.builder()
                .publicId(UUID.randomUUID().toString())
                .wallet(saved)
                .userPublicId(principal.getPublicId())
                .amount(request.getAmount())
                .type(TransactionType.DEPOSIT)
                .status(TransactionStatus.SUCCESS)
                .referenceId(ref)
                .description("Wallet top-up via " + (request.getPaymentMethod() != null ? request.getPaymentMethod() : "Razorpay / UPI"))
                .paymentMethod(request.getPaymentMethod() != null ? request.getPaymentMethod() : "RAZORPAY")
                .balanceAfter(newBalance)
                .build();
        transactionRepository.save(tx);

        log.info("User {} added ₹{} to wallet. New balance: ₹{}", principal.getUsername(), request.getAmount(), newBalance);

        List<WalletTransaction> transactions = transactionRepository.findByUserPublicIdOrderByCreatedAtDesc(principal.getPublicId());
        return WalletResponse.fromEntity(saved, transactions.stream().map(WalletTransactionResponse::fromEntity).toList());
    }

    @Transactional
    public WalletTransactionResponse deductForAppointment(DeductFundsRequest request) {
        // Idempotency: Check if already deducted for this appointment
        List<WalletTransaction> existing = transactionRepository.findByReferenceId(request.getAppointmentPublicId());
        for (WalletTransaction tx : existing) {
            if (tx.getType() == TransactionType.PAYMENT_DEDUCTION && tx.getStatus() == TransactionStatus.SUCCESS) {
                log.info("Payment already deducted for appointment {}. Returning existing transaction {}.",
                        request.getAppointmentPublicId(), tx.getPublicId());
                return WalletTransactionResponse.fromEntity(tx);
            }
        }

        BigDecimal lawyerFee = amountOr(request.getLawyerFee(), request.getAmount());
        BigDecimal platformFee = amountOr(request.getPlatformFee(), BigDecimal.ZERO);
        BigDecimal gstAmount = amountOr(request.getGstAmount(), BigDecimal.ZERO);
        BigDecimal expectedTotal = lawyerFee.add(platformFee).add(gstAmount).setScale(2, java.math.RoundingMode.HALF_UP);
        if (request.getAmount().compareTo(expectedTotal) != 0) {
            throw new ApiException("Payment breakdown does not match the total amount.", HttpStatus.BAD_REQUEST, "INVALID_FEE_BREAKDOWN");
        }

        // 1. Client Wallet Deduction
        Wallet clientWallet = walletRepository.findByUserPublicIdForUpdate(request.getClientUserPublicId())
                .orElseGet(() -> getOrCreateWalletEntity(request.getClientUserPublicId(), "client", "CLIENT"));

        if (clientWallet.getBalance().compareTo(request.getAmount()) < 0) {
            throw new ApiException(
                    String.format("Insufficient wallet balance (Current: ₹%s, Required: ₹%s). Please add funds to proceed.",
                            clientWallet.getBalance().toPlainString(), request.getAmount().toPlainString()),
                    HttpStatus.BAD_REQUEST, "INSUFFICIENT_WALLET_BALANCE");
        }

        BigDecimal newClientBalance = clientWallet.getBalance().subtract(request.getAmount());
        clientWallet.setBalance(newClientBalance);
        BigDecimal currentClientEscrow = clientWallet.getEscrowBalance() != null ? clientWallet.getEscrowBalance() : BigDecimal.ZERO;
        clientWallet.setEscrowBalance(currentClientEscrow.add(request.getAmount()));
        Wallet savedClientWallet = walletRepository.save(clientWallet);

        WalletTransaction clientTx = WalletTransaction.builder()
                .publicId(UUID.randomUUID().toString())
                .wallet(savedClientWallet)
                .userPublicId(request.getClientUserPublicId())
                .amount(request.getAmount().negate())
                .type(TransactionType.PAYMENT_DEDUCTION)
                .status(TransactionStatus.SUCCESS)
                .referenceId(request.getAppointmentPublicId())
                .description(request.getDescription() != null ? request.getDescription() : "Retainer payment for consultation")
                .paymentMethod("WALLET")
                .balanceAfter(newClientBalance)
                .build();
        WalletTransaction savedClientTx = transactionRepository.save(clientTx);

        // 2. Lawyer Wallet: Credit Consultation Fee into Non-Withdrawable Escrow
        if (request.getLawyerUserPublicId() != null && !request.getLawyerUserPublicId().isBlank()) {
            Wallet lawyerWallet = walletRepository.findByUserPublicIdForUpdate(request.getLawyerUserPublicId())
                    .orElseGet(() -> getOrCreateWalletEntity(request.getLawyerUserPublicId(), "lawyer", "LAWYER"));

            BigDecimal currentLawyerEscrow = lawyerWallet.getEscrowBalance() != null ? lawyerWallet.getEscrowBalance() : BigDecimal.ZERO;
            BigDecimal newLawyerEscrow = currentLawyerEscrow.add(lawyerFee);
            lawyerWallet.setEscrowBalance(newLawyerEscrow);
            Wallet savedLawyerWallet = walletRepository.save(lawyerWallet);

            WalletTransaction lawyerTx = WalletTransaction.builder()
                    .publicId(UUID.randomUUID().toString())
                    .wallet(savedLawyerWallet)
                    .userPublicId(request.getLawyerUserPublicId())
                    .amount(lawyerFee)
                    .type(TransactionType.ESCROW_HOLD)
                    .status(TransactionStatus.SUCCESS)
                    .referenceId(request.getAppointmentPublicId())
                    .description("Consultation fee held in non-withdrawable escrow #" + request.getAppointmentPublicId().substring(0, Math.min(8, request.getAppointmentPublicId().length())))
                    .paymentMethod("ESCROW_HOLD")
                    .balanceAfter(savedLawyerWallet.getBalance())
                    .build();
            transactionRepository.save(lawyerTx);

            log.info("Credited ₹{} to non-withdrawable escrow for lawyer {}. Total escrow: ₹{}",
                    request.getAmount(), request.getLawyerUserPublicId(), newLawyerEscrow);
        }

        holdSystemComponent(PLATFORM_FEE_ACCOUNT, "LawinoMeet platform fees", platformFee,
                request.getAppointmentPublicId(), TransactionType.PLATFORM_FEE, "Platform fee held pending appointment outcome");
        holdSystemComponent(PLATFORM_GST_ACCOUNT, "LawinoMeet GST payable", gstAmount,
                request.getAppointmentPublicId(), TransactionType.GST_LIABILITY, "GST held pending appointment outcome");

        log.info("Deducted ₹{} from client {} for appointment {}. New balance: ₹{}",
                request.getAmount(), request.getClientUserPublicId(), request.getAppointmentPublicId(), newClientBalance);

        return WalletTransactionResponse.fromEntity(savedClientTx);
    }

    @Transactional
    public WalletTransactionResponse settleToLawyer(SettleFundsRequest request) {
        // Idempotency: Check if already settled for this appointment
        List<WalletTransaction> existing = transactionRepository.findByReferenceId(request.getAppointmentPublicId());
        for (WalletTransaction tx : existing) {
            if (tx.getType() == TransactionType.ESCROW_RELEASE && tx.getStatus() == TransactionStatus.SUCCESS) {
                log.info("Settlement already completed for appointment {}. Returning existing transaction {}.",
                        request.getAppointmentPublicId(), tx.getPublicId());
                return WalletTransactionResponse.fromEntity(tx);
            }
        }

        BigDecimal lawyerFee = amountOr(request.getLawyerFee(), request.getAmount());
        BigDecimal platformFee = amountOr(request.getPlatformFee(), BigDecimal.ZERO);
        BigDecimal gstAmount = amountOr(request.getGstAmount(), BigDecimal.ZERO);
        BigDecimal total = lawyerFee.add(platformFee).add(gstAmount).setScale(2, java.math.RoundingMode.HALF_UP);
        if (request.getAmount().compareTo(total) != 0) {
            throw new ApiException("Settlement breakdown does not match the charged amount.", HttpStatus.BAD_REQUEST, "INVALID_FEE_BREAKDOWN");
        }

        // 1. Lawyer Wallet Settlement: Move only the lawyer fee from escrow to withdrawable balance.
        Wallet lawyerWallet = walletRepository.findByUserPublicIdForUpdate(request.getLawyerUserPublicId())
                .orElseGet(() -> getOrCreateWalletEntity(request.getLawyerUserPublicId(), "lawyer", "LAWYER"));

        BigDecimal currentLawyerEscrow = lawyerWallet.getEscrowBalance() != null ? lawyerWallet.getEscrowBalance() : BigDecimal.ZERO;
        BigDecimal newLawyerEscrow = currentLawyerEscrow.subtract(lawyerFee);
        if (newLawyerEscrow.compareTo(BigDecimal.ZERO) < 0) {
            newLawyerEscrow = BigDecimal.ZERO;
        }
        lawyerWallet.setEscrowBalance(newLawyerEscrow);

        BigDecimal newLawyerBalance = lawyerWallet.getBalance().add(lawyerFee);
        lawyerWallet.setBalance(newLawyerBalance);
        Wallet savedLawyerWallet = walletRepository.save(lawyerWallet);

        WalletTransaction lawyerTx = WalletTransaction.builder()
                .publicId(UUID.randomUUID().toString())
                .wallet(savedLawyerWallet)
                .userPublicId(request.getLawyerUserPublicId())
                .amount(lawyerFee)
                .type(TransactionType.ESCROW_RELEASE)
                .status(TransactionStatus.SUCCESS)
                .referenceId(request.getAppointmentPublicId())
                .description(request.getDescription() != null ? request.getDescription() : "Settlement fee released for completed consultation")
                .paymentMethod("ESCROW_SETTLEMENT")
                .balanceAfter(newLawyerBalance)
                .build();
        WalletTransaction savedLawyerTx = transactionRepository.save(lawyerTx);

        settleSystemComponent(PLATFORM_FEE_ACCOUNT, "LawinoMeet platform fees", platformFee,
                request.getAppointmentPublicId(), TransactionType.PLATFORM_FEE, "Platform service fee collected");
        settleSystemComponent(PLATFORM_GST_ACCOUNT, "LawinoMeet GST payable", gstAmount,
                request.getAppointmentPublicId(), TransactionType.GST_COLLECTION, "GST liability collected on platform fee");

        // 2. Client Wallet: Clear corresponding Escrow hold
        if (request.getClientUserPublicId() != null && !request.getClientUserPublicId().isBlank()) {
            walletRepository.findByUserPublicIdForUpdate(request.getClientUserPublicId()).ifPresent(clientWallet -> {
                BigDecimal currentClientEscrow = clientWallet.getEscrowBalance() != null ? clientWallet.getEscrowBalance() : BigDecimal.ZERO;
                BigDecimal newClientEscrow = currentClientEscrow.subtract(total);
                if (newClientEscrow.compareTo(BigDecimal.ZERO) < 0) {
                    newClientEscrow = BigDecimal.ZERO;
                }
                clientWallet.setEscrowBalance(newClientEscrow);
                walletRepository.save(clientWallet);
            });
        }

        log.info("Settled ₹{} to lawyer {} for appointment {}. New balance: ₹{}, Remaining escrow: ₹{}",
                request.getAmount(), request.getLawyerUserPublicId(), request.getAppointmentPublicId(), newLawyerBalance, newLawyerEscrow);

        return WalletTransactionResponse.fromEntity(savedLawyerTx);
    }

    @Transactional
    public WalletTransactionResponse refundForAppointment(RefundFundsRequest request) {
        // Idempotency: Check if already refunded
        List<WalletTransaction> existing = transactionRepository.findByReferenceId(request.getAppointmentPublicId());
        for (WalletTransaction tx : existing) {
            if (tx.getType() == TransactionType.REFUND && tx.getStatus() == TransactionStatus.SUCCESS) {
                log.info("Refund already processed for appointment {}. Returning existing transaction {}.",
                        request.getAppointmentPublicId(), tx.getPublicId());
                return WalletTransactionResponse.fromEntity(tx);
            }
        }

        BigDecimal chargedAmount = amountOr(request.getChargedAmount(), request.getAmount());
        BigDecimal lawyerFee = amountOr(request.getLawyerFee(), chargedAmount);
        BigDecimal platformFee = amountOr(request.getPlatformFee(), BigDecimal.ZERO);
        BigDecimal gstAmount = amountOr(request.getGstAmount(), BigDecimal.ZERO);
        BigDecimal lawyerRetained = amountOr(request.getLawyerRetainedAmount(), BigDecimal.ZERO);
        BigDecimal platformRetained = amountOr(request.getPlatformFeeRetainedAmount(), BigDecimal.ZERO);
        BigDecimal gstRetained = amountOr(request.getGstRetainedAmount(), BigDecimal.ZERO);
        BigDecimal accounted = request.getAmount().add(lawyerRetained).add(platformRetained).add(gstRetained);
        if (accounted.compareTo(chargedAmount) != 0 ||
                lawyerFee.add(platformFee).add(gstAmount).compareTo(chargedAmount) != 0) {
            throw new ApiException("Refund breakdown does not match the original charge.", HttpStatus.BAD_REQUEST, "INVALID_REFUND_BREAKDOWN");
        }

        // Restore the client refund and clear the entire original escrow hold.
        Wallet clientWallet = walletRepository.findByUserPublicIdForUpdate(request.getClientUserPublicId())
                .orElseGet(() -> getOrCreateWalletEntity(request.getClientUserPublicId(), "client", "CLIENT"));

        BigDecimal currentClientEscrow = clientWallet.getEscrowBalance() != null ? clientWallet.getEscrowBalance() : BigDecimal.ZERO;
        BigDecimal newClientEscrow = currentClientEscrow.subtract(chargedAmount);
        if (newClientEscrow.compareTo(BigDecimal.ZERO) < 0) {
            newClientEscrow = BigDecimal.ZERO;
        }
        clientWallet.setEscrowBalance(newClientEscrow);

        BigDecimal newClientBalance = clientWallet.getBalance().add(request.getAmount());
        clientWallet.setBalance(newClientBalance);
        Wallet savedClientWallet = walletRepository.save(clientWallet);

        WalletTransaction refundTx = WalletTransaction.builder()
                .publicId(UUID.randomUUID().toString())
                .wallet(savedClientWallet)
                .userPublicId(request.getClientUserPublicId())
                .amount(request.getAmount())
                .type(TransactionType.REFUND)
                .status(TransactionStatus.SUCCESS)
                .referenceId(request.getAppointmentPublicId())
                .description(request.getDescription() != null ? request.getDescription() : "Refund for cancelled consultation #" + request.getAppointmentPublicId().substring(0, Math.min(8, request.getAppointmentPublicId().length())))
                .paymentMethod("WALLET_REFUND")
                .balanceAfter(newClientBalance)
                .build();
        WalletTransaction savedRefundTx = transactionRepository.save(refundTx);

        // Remove the lawyer's held fee; any client-cancellation retention is paid to the lawyer.
        if (request.getLawyerUserPublicId() != null && !request.getLawyerUserPublicId().isBlank()) {
            Wallet lawyerWallet = walletRepository.findByUserPublicIdForUpdate(request.getLawyerUserPublicId())
                    .orElseGet(() -> getOrCreateWalletEntity(request.getLawyerUserPublicId(), "lawyer", "LAWYER"));
            lawyerWallet.setEscrowBalance(nonNegative(amountOr(lawyerWallet.getEscrowBalance(), BigDecimal.ZERO).subtract(lawyerFee)));
            lawyerWallet.setBalance(lawyerWallet.getBalance().add(lawyerRetained));
            Wallet savedLawyer = walletRepository.save(lawyerWallet);
            if (lawyerRetained.signum() > 0) {
                recordTransaction(savedLawyer, request.getLawyerUserPublicId(), lawyerRetained,
                        TransactionType.CANCELLATION_FEE, request.getAppointmentPublicId(),
                        "Lawyer fee retained under client cancellation policy", "CANCELLATION_FEE", savedLawyer.getBalance());
            }
        }

        releaseSystemComponent(PLATFORM_FEE_ACCOUNT, "LawinoMeet platform fees", platformFee, platformRetained,
                request.getAppointmentPublicId(), TransactionType.PLATFORM_FEE, "Platform fee retained after cancellation");
        releaseSystemComponent(PLATFORM_GST_ACCOUNT, "LawinoMeet GST payable", gstAmount, gstRetained,
                request.getAppointmentPublicId(), TransactionType.GST_LIABILITY, "GST retained after cancellation");

        log.info("Refunded ₹{} to client {} for cancelled appointment {}. New balance: ₹{}",
                request.getAmount(), request.getClientUserPublicId(), request.getAppointmentPublicId(), newClientBalance);

        return WalletTransactionResponse.fromEntity(savedRefundTx);
    }

    @Transactional
    public WalletTransactionResponse adminRefundTopUp(RefundFundsRequest request) {
        if (request.getAmount() == null || request.getAmount().signum() <= 0) {
            throw new ApiException("Refund top-up amount must be greater than zero.", HttpStatus.BAD_REQUEST, "INVALID_AMOUNT");
        }

        List<WalletTransaction> existing = transactionRepository.findByReferenceId(request.getAppointmentPublicId());
        for (WalletTransaction tx : existing) {
            if (tx.getType() == TransactionType.REFUND
                    && tx.getStatus() == TransactionStatus.SUCCESS
                    && "ADMIN_MANUAL_FULL_REFUND".equals(tx.getPaymentMethod())) {
                return WalletTransactionResponse.fromEntity(tx);
            }
        }

        Wallet clientWallet = walletRepository.findByUserPublicIdForUpdate(request.getClientUserPublicId())
                .orElseGet(() -> getOrCreateWalletEntity(request.getClientUserPublicId(), "client", "CLIENT"));
        BigDecimal newBalance = clientWallet.getBalance().add(request.getAmount());
        clientWallet.setBalance(newBalance);
        Wallet savedClientWallet = walletRepository.save(clientWallet);

        WalletTransaction tx = WalletTransaction.builder()
                .publicId(UUID.randomUUID().toString())
                .wallet(savedClientWallet)
                .userPublicId(request.getClientUserPublicId())
                .amount(request.getAmount())
                .type(TransactionType.REFUND)
                .status(TransactionStatus.SUCCESS)
                .referenceId(request.getAppointmentPublicId())
                .description(request.getDescription() != null
                        ? request.getDescription()
                        : "Admin manual full refund adjustment for appointment #" + request.getAppointmentPublicId().substring(0, Math.min(8, request.getAppointmentPublicId().length())))
                .paymentMethod("ADMIN_MANUAL_FULL_REFUND")
                .balanceAfter(newBalance)
                .build();
        WalletTransaction savedTx = transactionRepository.save(tx);

        log.info("Admin manual full refund of ₹{} credited to client {} for appointment {}",
                request.getAmount(), request.getClientUserPublicId(), request.getAppointmentPublicId());
        return WalletTransactionResponse.fromEntity(savedTx);
    }

    @Transactional
    public WalletResponse withdraw(UserPrincipal principal, WithdrawFundsRequest request) {
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException("Withdrawal amount must be greater than zero.", HttpStatus.BAD_REQUEST, "INVALID_AMOUNT");
        }

        BigDecimal minWithdrawal = platformSettingsService.getSettings().getMinimumWithdrawalAmount();
        if (minWithdrawal != null && request.getAmount().compareTo(minWithdrawal) < 0) {
            throw new ApiException(
                    "Minimum withdrawal amount is ₹" + minWithdrawal.stripTrailingZeros().toPlainString() + ".",
                    HttpStatus.BAD_REQUEST,
                    "BELOW_MINIMUM_WITHDRAWAL");
        }

        Wallet wallet = walletRepository.findByUserPublicIdForUpdate(principal.getPublicId())
                .orElseThrow(() -> new ApiException("Wallet not found.", HttpStatus.NOT_FOUND, "WALLET_NOT_FOUND"));

        if (wallet.getBalance().compareTo(request.getAmount()) < 0) {
            throw new ApiException("Requested amount exceeds withdrawable balance.", HttpStatus.BAD_REQUEST, "INSUFFICIENT_FUNDS");
        }

        BigDecimal newBalance = wallet.getBalance().subtract(request.getAmount());
        wallet.setBalance(newBalance);
        Wallet saved = walletRepository.save(wallet);

        String methodDesc = "BANK".equalsIgnoreCase(request.getPayoutMethod())
                ? String.format("Bank (%s, A/C %s, IFSC %s)",
                        request.getAccountHolder() != null && !request.getAccountHolder().isBlank() ? request.getAccountHolder() : "Account Holder",
                        request.getAccountNumber() != null && !request.getAccountNumber().isBlank() ? request.getAccountNumber() : "Verified",
                        request.getIfsc() != null && !request.getIfsc().isBlank() ? request.getIfsc() : "Verified")
                : "UPI (" + (request.getUpiId() != null && !request.getUpiId().isBlank() ? request.getUpiId() : "Verified") + ")";

        String fullDescription = "Withdrawal request via " + methodDesc + " (Pending admin approval)";
        if (fullDescription.length() > 300) {
            fullDescription = fullDescription.substring(0, 297) + "...";
        }

        WalletTransaction tx = WalletTransaction.builder()
                .publicId(UUID.randomUUID().toString())
                .wallet(saved)
                .userPublicId(principal.getPublicId())
                .amount(request.getAmount().negate())
                .type(TransactionType.WITHDRAWAL)
                .status(TransactionStatus.PENDING)
                .referenceId("WD-" + UUID.randomUUID().toString().substring(0, 10).toUpperCase())
                .description(fullDescription)
                .paymentMethod(request.getPayoutMethod() != null ? request.getPayoutMethod() : "BANK")
                .balanceAfter(newBalance)
                .build();
        transactionRepository.save(tx);

        log.info("User {} requested withdrawal of ₹{} (pending admin approval). Remaining balance: ₹{}",
                principal.getUsername(), request.getAmount(), newBalance);

        List<WalletTransaction> transactions = transactionRepository.findByUserPublicIdOrderByCreatedAtDesc(principal.getPublicId());
        return WalletResponse.fromEntity(saved, transactions.stream().map(WalletTransactionResponse::fromEntity).toList());
    }

    @Transactional(readOnly = true)
    public List<WalletTransactionResponse> getTransactions(UserPrincipal principal) {
        List<WalletTransaction> list = transactionRepository.findByUserPublicIdOrderByCreatedAtDesc(principal.getPublicId());
        return list.stream().map(WalletTransactionResponse::fromEntity).toList();
    }

    @Transactional(readOnly = true)
    public List<AdminWithdrawalDto> getCompanyLedgerTransactions() {
        return transactionRepository.findTop200ByOrderByCreatedAtDesc()
                .stream()
                .map(tx -> {
                    Wallet w = tx.getWallet();
                    return AdminWithdrawalDto.builder()
                            .publicId(tx.getPublicId())
                            .userPublicId(tx.getUserPublicId())
                            .username(w != null ? w.getUsername() : tx.getUserPublicId())
                            .userRole(tx.getType() != null ? tx.getType().name() : null)
                            .amount(tx.getAmount())
                            .status(tx.getStatus())
                            .referenceId(tx.getReferenceId())
                            .description(tx.getDescription())
                            .paymentMethod(tx.getPaymentMethod())
                            .balanceAfter(tx.getBalanceAfter())
                            .createdAt(tx.getCreatedAt())
                            .build();
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminWithdrawalDto> getAdminWithdrawals(String statusFilter) {
        List<WalletTransaction> list;
        if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)) {
            TransactionStatus parsedStatus;
            try {
                parsedStatus = TransactionStatus.valueOf(statusFilter.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new ApiException("Invalid withdrawal status filter: " + statusFilter, HttpStatus.BAD_REQUEST, "INVALID_STATUS");
            }
            list = transactionRepository.findByTypeAndStatusOrderByCreatedAtDesc(TransactionType.WITHDRAWAL, parsedStatus);
        } else {
            list = transactionRepository.findByTypeOrderByCreatedAtDesc(TransactionType.WITHDRAWAL);
        }
        return list.stream().map(this::toAdminWithdrawalDto).toList();
    }

    @Transactional
    public AdminWithdrawalDto processWithdrawalDecision(String publicId, WithdrawalDecisionRequest request) {
        WalletTransaction tx = transactionRepository.findByPublicId(publicId)
                .orElseThrow(() -> new ApiException("Withdrawal request not found.", HttpStatus.NOT_FOUND, "WITHDRAWAL_NOT_FOUND"));

        if (tx.getType() != TransactionType.WITHDRAWAL) {
            throw new ApiException("Transaction is not a withdrawal request.", HttpStatus.BAD_REQUEST, "INVALID_TRANSACTION_TYPE");
        }
        if (tx.getStatus() != TransactionStatus.PENDING) {
            throw new ApiException("Withdrawal request has already been processed with status: " + tx.getStatus(),
                    HttpStatus.CONFLICT, "WITHDRAWAL_ALREADY_PROCESSED");
        }

        String action = request != null && request.getAction() != null ? request.getAction().trim().toUpperCase() : "";
        boolean approve = "APPROVE".equals(action) || "APPROVED".equals(action) || "SUCCESS".equals(action);
        boolean reject = "REJECT".equals(action) || "REJECTED".equals(action) || "FAILED".equals(action);
        if (!approve && !reject) {
            throw new ApiException("Action must be APPROVE or REJECT.", HttpStatus.BAD_REQUEST, "INVALID_ACTION");
        }

        BigDecimal withdrawalAmount = tx.getAmount() != null ? tx.getAmount().abs() : BigDecimal.ZERO;
        if (approve) {
            tx.setStatus(TransactionStatus.SUCCESS);
            StringBuilder desc = new StringBuilder(tx.getDescription() != null ? tx.getDescription().replace(" (Pending admin approval)", "") : "Withdrawal payout");
            desc.append(" — Approved & paid manually");
            if (request.getPayoutReference() != null && !request.getPayoutReference().isBlank()) {
                desc.append(" (Ref: ").append(request.getPayoutReference().trim()).append(")");
            }
            if (request.getNotes() != null && !request.getNotes().isBlank()) {
                desc.append(" | ").append(request.getNotes().trim());
            }
            tx.setDescription(desc.length() > 300 ? desc.substring(0, 297) + "..." : desc.toString());
            WalletTransaction savedTx = transactionRepository.save(tx);
            log.info("Admin approved withdrawal {} (₹{}) for user {}", savedTx.getReferenceId(), withdrawalAmount, savedTx.getUserPublicId());
            return toAdminWithdrawalDto(savedTx);
        }

        Wallet wallet = walletRepository.findByUserPublicIdForUpdate(tx.getUserPublicId())
                .orElseThrow(() -> new ApiException("Wallet not found for user.", HttpStatus.NOT_FOUND, "WALLET_NOT_FOUND"));
        BigDecimal restoredBalance = wallet.getBalance().add(withdrawalAmount);
        wallet.setBalance(restoredBalance);
        walletRepository.save(wallet);

        tx.setStatus(TransactionStatus.FAILED);
        tx.setBalanceAfter(restoredBalance);
        String reason = request != null && request.getNotes() != null && !request.getNotes().isBlank()
                ? request.getNotes().trim()
                : "Rejected by platform admin; funds returned to wallet";
        String desc = (tx.getDescription() != null ? tx.getDescription().replace(" (Pending admin approval)", "") : "Withdrawal request")
                + " — Rejected: " + reason;
        tx.setDescription(desc.length() > 300 ? desc.substring(0, 297) + "..." : desc);
        WalletTransaction savedTx = transactionRepository.save(tx);
        log.info("Admin rejected withdrawal {} (₹{}) for user {}. Balance restored to ₹{}",
                savedTx.getReferenceId(), withdrawalAmount, savedTx.getUserPublicId(), restoredBalance);
        return toAdminWithdrawalDto(savedTx);
    }

    private AdminWithdrawalDto toAdminWithdrawalDto(WalletTransaction tx) {
        Wallet wallet = tx.getWallet();
        return AdminWithdrawalDto.builder()
                .publicId(tx.getPublicId())
                .userPublicId(tx.getUserPublicId())
                .username(wallet != null ? wallet.getUsername() : null)
                .userRole(wallet != null ? wallet.getUserRole() : null)
                .amount(tx.getAmount() != null ? tx.getAmount().abs() : BigDecimal.ZERO)
                .status(tx.getStatus())
                .referenceId(tx.getReferenceId())
                .description(tx.getDescription())
                .paymentMethod(tx.getPaymentMethod())
                .balanceAfter(tx.getBalanceAfter())
                .createdAt(tx.getCreatedAt())
                .build();
    }

    private Wallet systemWallet(String userPublicId, String username) {
        return walletRepository.findByUserPublicIdForUpdate(userPublicId)
                .orElseGet(() -> getOrCreateWalletEntity(userPublicId, username, "SYSTEM"));
    }

    private void holdSystemComponent(String accountId, String username, BigDecimal amount, String referenceId,
                                     TransactionType type, String description) {
        if (amount == null || amount.signum() <= 0) return;
        Wallet wallet = systemWallet(accountId, username);
        wallet.setEscrowBalance(amountOr(wallet.getEscrowBalance(), BigDecimal.ZERO).add(amount));
        Wallet saved = walletRepository.save(wallet);
        recordTransaction(saved, accountId, amount, type, referenceId, description, "ESCROW_HOLD", saved.getBalance());
    }

    private void settleSystemComponent(String accountId, String username, BigDecimal amount, String referenceId,
                                       TransactionType type, String description) {
        if (amount == null || amount.signum() <= 0) return;
        Wallet wallet = systemWallet(accountId, username);
        wallet.setEscrowBalance(nonNegative(amountOr(wallet.getEscrowBalance(), BigDecimal.ZERO).subtract(amount)));
        wallet.setBalance(wallet.getBalance().add(amount));
        Wallet saved = walletRepository.save(wallet);
        recordTransaction(saved, accountId, amount, type, referenceId, description, "PLATFORM_SETTLEMENT", saved.getBalance());
    }

    private void releaseSystemComponent(String accountId, String username, BigDecimal heldAmount, BigDecimal retainedAmount,
                                        String referenceId, TransactionType type, String description) {
        if (heldAmount == null || heldAmount.signum() <= 0) return;
        Wallet wallet = systemWallet(accountId, username);
        wallet.setEscrowBalance(nonNegative(amountOr(wallet.getEscrowBalance(), BigDecimal.ZERO).subtract(heldAmount)));
        wallet.setBalance(wallet.getBalance().add(retainedAmount));
        Wallet saved = walletRepository.save(wallet);
        BigDecimal ledgerAmount = retainedAmount.signum() > 0 ? retainedAmount : heldAmount.negate();
        recordTransaction(saved, accountId, ledgerAmount, type, referenceId, description, "CANCELLATION", saved.getBalance());
    }

    private void recordTransaction(Wallet wallet, String accountId, BigDecimal amount, TransactionType type,
                                   String referenceId, String description, String paymentMethod, BigDecimal balanceAfter) {
        transactionRepository.save(WalletTransaction.builder()
                .publicId(UUID.randomUUID().toString())
                .wallet(wallet)
                .userPublicId(accountId)
                .amount(amount)
                .type(type)
                .status(TransactionStatus.SUCCESS)
                .referenceId(referenceId)
                .description(description)
                .paymentMethod(paymentMethod)
                .balanceAfter(balanceAfter)
                .build());
    }

    private static BigDecimal amountOr(BigDecimal value, BigDecimal fallback) {
        return value != null ? value : fallback;
    }

    private static BigDecimal nonNegative(BigDecimal value) {
        return value.max(BigDecimal.ZERO);
    }
}

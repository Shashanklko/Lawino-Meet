package com.lawinomeet.user;

import com.lawinomeet.user.dto.AddFundsRequest;
import com.lawinomeet.user.dto.AdminWithdrawalDto;
import com.lawinomeet.user.dto.DeductFundsRequest;
import com.lawinomeet.user.dto.RefundFundsRequest;
import com.lawinomeet.user.dto.SettleFundsRequest;
import com.lawinomeet.user.dto.WithdrawFundsRequest;
import com.lawinomeet.user.dto.WithdrawalDecisionRequest;
import com.lawinomeet.user.entity.TransactionStatus;
import com.lawinomeet.user.entity.Wallet;
import com.lawinomeet.user.repository.WalletRepository;
import com.lawinomeet.user.repository.WalletTransactionRepository;
import com.lawinomeet.user.security.UserPrincipal;
import com.lawinomeet.user.service.WalletService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class WalletFeePolicyTest {

    private static final String PLATFORM_FEE_ACCOUNT = "LAWinoMeet-PLATFORM-FEES";
    private static final String PLATFORM_GST_ACCOUNT = "LAWinoMeet-PLATFORM-GST";

    @Autowired
    private WalletService walletService;

    @Autowired
    private WalletRepository walletRepository;

    @Autowired
    private WalletTransactionRepository transactionRepository;

    @BeforeEach
    void cleanup() {
        transactionRepository.deleteAll();
        walletRepository.deleteAll();
    }

    private void seedClientBalance(String clientId, BigDecimal amount) {
        UserPrincipal principal = UserPrincipal.create(
                clientId, "client_" + clientId.substring(0, 6), "client@example.com", "CLIENT");
        AddFundsRequest req = new AddFundsRequest();
        req.setAmount(amount);
        req.setPaymentMethod("UPI");
        walletService.addFunds(principal, req);
    }

    private void deductStandardFee(String clientId, String lawyerId, String appointmentId) {
        DeductFundsRequest req = new DeductFundsRequest();
        req.setClientUserPublicId(clientId);
        req.setLawyerUserPublicId(lawyerId);
        req.setAmount(new BigDecimal("1118.00"));
        req.setLawyerFee(new BigDecimal("1000.00"));
        req.setPlatformFee(new BigDecimal("100.00"));
        req.setGstAmount(new BigDecimal("18.00"));
        req.setAppointmentPublicId(appointmentId);
        walletService.deductForAppointment(req);
    }

    @Test
    void testDeductAndSettleSplitsLawyerFeePlatformFeeAndGst() {
        String clientId = UUID.randomUUID().toString();
        String lawyerId = UUID.randomUUID().toString();
        String aptId = UUID.randomUUID().toString();
        seedClientBalance(clientId, new BigDecimal("2000.00"));

        deductStandardFee(clientId, lawyerId, aptId);

        Wallet clientAfterDeduct = walletRepository.findByUserPublicId(clientId).orElseThrow();
        Wallet lawyerAfterDeduct = walletRepository.findByUserPublicId(lawyerId).orElseThrow();
        Wallet platformAfterDeduct = walletRepository.findByUserPublicId(PLATFORM_FEE_ACCOUNT).orElseThrow();
        Wallet gstAfterDeduct = walletRepository.findByUserPublicId(PLATFORM_GST_ACCOUNT).orElseThrow();

        assertThat(clientAfterDeduct.getBalance()).isEqualByComparingTo("882.00");
        assertThat(clientAfterDeduct.getEscrowBalance()).isEqualByComparingTo("1118.00");
        assertThat(lawyerAfterDeduct.getEscrowBalance()).isEqualByComparingTo("1000.00");
        assertThat(platformAfterDeduct.getEscrowBalance()).isEqualByComparingTo("100.00");
        assertThat(gstAfterDeduct.getEscrowBalance()).isEqualByComparingTo("18.00");

        SettleFundsRequest settleReq = new SettleFundsRequest();
        settleReq.setLawyerUserPublicId(lawyerId);
        settleReq.setClientUserPublicId(clientId);
        settleReq.setAmount(new BigDecimal("1118.00"));
        settleReq.setLawyerFee(new BigDecimal("1000.00"));
        settleReq.setPlatformFee(new BigDecimal("100.00"));
        settleReq.setGstAmount(new BigDecimal("18.00"));
        settleReq.setAppointmentPublicId(aptId);
        walletService.settleToLawyer(settleReq);

        Wallet lawyerAfterSettle = walletRepository.findByUserPublicId(lawyerId).orElseThrow();
        Wallet platformAfterSettle = walletRepository.findByUserPublicId(PLATFORM_FEE_ACCOUNT).orElseThrow();
        Wallet gstAfterSettle = walletRepository.findByUserPublicId(PLATFORM_GST_ACCOUNT).orElseThrow();

        assertThat(lawyerAfterSettle.getBalance()).isEqualByComparingTo("1000.00");
        assertThat(lawyerAfterSettle.getEscrowBalance()).isEqualByComparingTo("0.00");
        assertThat(platformAfterSettle.getBalance()).isEqualByComparingTo("100.00");
        assertThat(gstAfterSettle.getBalance()).isEqualByComparingTo("18.00");
    }

    @Test
    void testClientCancelPrior2HoursRefunds90PercentLawyerFeeAndRetainsPlatformAndGst() {
        String clientId = UUID.randomUUID().toString();
        String lawyerId = UUID.randomUUID().toString();
        String aptId = UUID.randomUUID().toString();
        seedClientBalance(clientId, new BigDecimal("2000.00"));
        deductStandardFee(clientId, lawyerId, aptId);

        RefundFundsRequest refundReq = new RefundFundsRequest();
        refundReq.setClientUserPublicId(clientId);
        refundReq.setLawyerUserPublicId(lawyerId);
        refundReq.setAmount(new BigDecimal("900.00"));
        refundReq.setChargedAmount(new BigDecimal("1118.00"));
        refundReq.setLawyerFee(new BigDecimal("1000.00"));
        refundReq.setPlatformFee(new BigDecimal("100.00"));
        refundReq.setGstAmount(new BigDecimal("18.00"));
        refundReq.setLawyerRetainedAmount(new BigDecimal("100.00"));
        refundReq.setPlatformFeeRetainedAmount(new BigDecimal("100.00"));
        refundReq.setGstRetainedAmount(new BigDecimal("18.00"));
        refundReq.setAppointmentPublicId(aptId);
        walletService.refundForAppointment(refundReq);

        Wallet client = walletRepository.findByUserPublicId(clientId).orElseThrow();
        Wallet lawyer = walletRepository.findByUserPublicId(lawyerId).orElseThrow();
        Wallet platform = walletRepository.findByUserPublicId(PLATFORM_FEE_ACCOUNT).orElseThrow();
        Wallet gst = walletRepository.findByUserPublicId(PLATFORM_GST_ACCOUNT).orElseThrow();

        assertThat(client.getBalance()).isEqualByComparingTo("1782.00");
        assertThat(client.getEscrowBalance()).isEqualByComparingTo("0.00");
        assertThat(lawyer.getBalance()).isEqualByComparingTo("100.00");
        assertThat(lawyer.getEscrowBalance()).isEqualByComparingTo("0.00");
        assertThat(platform.getBalance()).isEqualByComparingTo("100.00");
        assertThat(gst.getBalance()).isEqualByComparingTo("18.00");
    }

    @Test
    void testPlatformOrLawyerFaultRefundsFullAmountIncludingPlatformAndGst() {
        String clientId = UUID.randomUUID().toString();
        String lawyerId = UUID.randomUUID().toString();
        String aptId = UUID.randomUUID().toString();
        seedClientBalance(clientId, new BigDecimal("2000.00"));
        deductStandardFee(clientId, lawyerId, aptId);

        RefundFundsRequest refundReq = new RefundFundsRequest();
        refundReq.setClientUserPublicId(clientId);
        refundReq.setLawyerUserPublicId(lawyerId);
        refundReq.setAmount(new BigDecimal("1118.00"));
        refundReq.setChargedAmount(new BigDecimal("1118.00"));
        refundReq.setLawyerFee(new BigDecimal("1000.00"));
        refundReq.setPlatformFee(new BigDecimal("100.00"));
        refundReq.setGstAmount(new BigDecimal("18.00"));
        refundReq.setLawyerRetainedAmount(new BigDecimal("0.00"));
        refundReq.setPlatformFeeRetainedAmount(new BigDecimal("0.00"));
        refundReq.setGstRetainedAmount(new BigDecimal("0.00"));
        refundReq.setAppointmentPublicId(aptId);
        walletService.refundForAppointment(refundReq);

        Wallet client = walletRepository.findByUserPublicId(clientId).orElseThrow();
        Wallet lawyer = walletRepository.findByUserPublicId(lawyerId).orElseThrow();
        Wallet platform = walletRepository.findByUserPublicId(PLATFORM_FEE_ACCOUNT).orElseThrow();
        Wallet gst = walletRepository.findByUserPublicId(PLATFORM_GST_ACCOUNT).orElseThrow();

        assertThat(client.getBalance()).isEqualByComparingTo("2000.00");
        assertThat(client.getEscrowBalance()).isEqualByComparingTo("0.00");
        assertThat(lawyer.getBalance()).isEqualByComparingTo("0.00");
        assertThat(lawyer.getEscrowBalance()).isEqualByComparingTo("0.00");
        assertThat(platform.getBalance()).isEqualByComparingTo("0.00");
        assertThat(gst.getBalance()).isEqualByComparingTo("0.00");
    }

    @Test
    void testWithdrawalRequiresAdminApprovalAndRejectRestoresBalance() {
        String lawyerId = UUID.randomUUID().toString();
        UserPrincipal lawyer = UserPrincipal.create(lawyerId, "adv_withdraw", "adv@example.com", "LAWYER");
        seedClientBalance(lawyerId, new BigDecimal("3000.00"));

        WithdrawFundsRequest req1 = new WithdrawFundsRequest();
        req1.setAmount(new BigDecimal("1500.00"));
        req1.setPayoutMethod("UPI");
        req1.setUpiId("adv@okaxis");
        walletService.withdraw(lawyer, req1);

        Wallet afterRequest = walletRepository.findByUserPublicId(lawyerId).orElseThrow();
        assertThat(afterRequest.getBalance()).isEqualByComparingTo("1500.00");

        var pendingList = walletService.getAdminWithdrawals("PENDING");
        assertThat(pendingList).hasSize(1);
        assertThat(pendingList.get(0).getStatus()).isEqualTo(TransactionStatus.PENDING);

        // Admin approves first withdrawal after manual transfer
        AdminWithdrawalDto approved = walletService.processWithdrawalDecision(
                pendingList.get(0).getPublicId(),
                WithdrawalDecisionRequest.builder().action("APPROVE").payoutReference("UTR998877").build()
        );
        assertThat(approved.getStatus()).isEqualTo(TransactionStatus.SUCCESS);
        assertThat(walletRepository.findByUserPublicId(lawyerId).orElseThrow().getBalance())
                .isEqualByComparingTo("1500.00");

        // Second withdrawal gets rejected -> balance restored
        WithdrawFundsRequest req2 = new WithdrawFundsRequest();
        req2.setAmount(new BigDecimal("1000.00"));
        req2.setPayoutMethod("BANK");
        req2.setAccountHolder("Adv Withdraw");
        req2.setAccountNumber("1234567890");
        req2.setIfsc("HDFC0001234");
        walletService.withdraw(lawyer, req2);

        assertThat(walletRepository.findByUserPublicId(lawyerId).orElseThrow().getBalance())
                .isEqualByComparingTo("500.00");

        var pendingSecond = walletService.getAdminWithdrawals("PENDING");
        assertThat(pendingSecond).hasSize(1);
        AdminWithdrawalDto rejected = walletService.processWithdrawalDecision(
                pendingSecond.get(0).getPublicId(),
                WithdrawalDecisionRequest.builder().action("REJECT").notes("Invalid IFSC").build()
        );
        assertThat(rejected.getStatus()).isEqualTo(TransactionStatus.FAILED);
        assertThat(walletRepository.findByUserPublicId(lawyerId).orElseThrow().getBalance())
                .isEqualByComparingTo("1500.00");
    }

    @Test
    void testAdminManualFullRefundTopUpAfterPartialRefund() {
        String clientId = UUID.randomUUID().toString();
        String lawyerId = UUID.randomUUID().toString();
        String aptId = UUID.randomUUID().toString();
        seedClientBalance(clientId, new BigDecimal("2000.00"));
        deductStandardFee(clientId, lawyerId, aptId);

        // Initial 2:8 partial refund (800.00 refunded)
        RefundFundsRequest partialReq = new RefundFundsRequest();
        partialReq.setClientUserPublicId(clientId);
        partialReq.setLawyerUserPublicId(lawyerId);
        partialReq.setAmount(new BigDecimal("800.00"));
        partialReq.setChargedAmount(new BigDecimal("1118.00"));
        partialReq.setLawyerFee(new BigDecimal("1000.00"));
        partialReq.setPlatformFee(new BigDecimal("100.00"));
        partialReq.setGstAmount(new BigDecimal("18.00"));
        partialReq.setLawyerRetainedAmount(new BigDecimal("200.00"));
        partialReq.setPlatformFeeRetainedAmount(new BigDecimal("100.00"));
        partialReq.setGstRetainedAmount(new BigDecimal("18.00"));
        partialReq.setAppointmentPublicId(aptId);
        walletService.refundForAppointment(partialReq);

        assertThat(walletRepository.findByUserPublicId(clientId).orElseThrow().getBalance())
                .isEqualByComparingTo("1682.00");

        // Admin manually credits remaining 318.00 after verifying platform/lawyer issue
        RefundFundsRequest topUpReq = new RefundFundsRequest();
        topUpReq.setClientUserPublicId(clientId);
        topUpReq.setAmount(new BigDecimal("318.00"));
        topUpReq.setAppointmentPublicId(aptId);
        topUpReq.setDescription("Admin verified platform outage");
        walletService.adminRefundTopUp(topUpReq);

        assertThat(walletRepository.findByUserPublicId(clientId).orElseThrow().getBalance())
                .isEqualByComparingTo("2000.00");
    }
}

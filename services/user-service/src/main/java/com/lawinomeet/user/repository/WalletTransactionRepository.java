package com.lawinomeet.user.repository;

import com.lawinomeet.user.entity.TransactionStatus;
import com.lawinomeet.user.entity.TransactionType;
import com.lawinomeet.user.entity.WalletTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, Long> {

    List<WalletTransaction> findByUserPublicIdOrderByCreatedAtDesc(String userPublicId);

    List<WalletTransaction> findByReferenceId(String referenceId);

    List<WalletTransaction> findByTypeOrderByCreatedAtDesc(TransactionType type);

    List<WalletTransaction> findByTypeAndStatusOrderByCreatedAtDesc(TransactionType type, TransactionStatus status);

    List<WalletTransaction> findTop200ByOrderByCreatedAtDesc();

    Optional<WalletTransaction> findByPublicId(String publicId);
}

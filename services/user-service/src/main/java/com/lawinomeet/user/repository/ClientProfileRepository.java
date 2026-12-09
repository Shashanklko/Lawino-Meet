package com.lawinomeet.user.repository;

import com.lawinomeet.user.entity.ClientProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface ClientProfileRepository extends JpaRepository<ClientProfile, Long> {

    Optional<ClientProfile> findByUserPublicId(String userPublicId);

    Optional<ClientProfile> findByShortUid(String shortUid);

    Optional<ClientProfile> findByUsernameIgnoreCase(String username);

    List<ClientProfile> findAllByUserPublicIdIn(List<String> userPublicIds);

    boolean existsByUserPublicId(String userPublicId);
}

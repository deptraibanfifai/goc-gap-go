package com.smartmessenger.repository;

import com.smartmessenger.model.PasswordReset;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import java.util.Optional;

public interface PasswordResetRepository extends JpaRepository<PasswordReset, String> {
    @Override @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<PasswordReset> findById(String email);
}

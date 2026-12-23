package com.smartmessenger.repository;

import com.smartmessenger.model.UserNotification;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserNotificationRepository extends JpaRepository<UserNotification, Long> {
  List<UserNotification> findByUserIdOrderByCreatedAtDescIdDesc(Long userId, Pageable page);

  Optional<UserNotification> findByIdAndUserId(Long id, Long userId);
}

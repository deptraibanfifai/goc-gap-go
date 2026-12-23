package com.smartmessenger.repository;

import com.smartmessenger.model.GroupReminder;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;

public interface GroupReminderRepository extends JpaRepository<GroupReminder, Long> {
  List<GroupReminder> findByConversationIdOrderByCreatedAtDescIdDesc(Long id, Pageable page);

  long countByConversationIdAndDeliveredAtIsNull(Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<GroupReminder> findByIdAndConversationId(Long id, Long conversationId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select r from GroupReminder r where r.deliveredAt is null and r.dueAt <= :now order by"
          + " r.dueAt, r.id")
  List<GroupReminder> lockDue(
      @org.springframework.data.repository.query.Param("now") Instant now, Pageable page);
}

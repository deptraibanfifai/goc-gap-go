package com.smartmessenger.repository;

import com.smartmessenger.model.ConversationPreference;
import java.time.Instant;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface ConversationPreferenceRepository
    extends JpaRepository<ConversationPreference, Long> {
  Optional<ConversationPreference> findByConversationIdAndUserId(Long id, Long userId);

  @Query(
      "select p.conversation.id from ConversationPreference p where p.user.id=:actor and"
          + " (p.mutedForever=true or p.mutedUntil>:now) and exists (select m.id from"
          + " ConversationMember m where m.conversation=p.conversation and m.user.id=:actor)")
  List<Long> muted(@Param("actor") Long actor, @Param("now") Instant now);
}

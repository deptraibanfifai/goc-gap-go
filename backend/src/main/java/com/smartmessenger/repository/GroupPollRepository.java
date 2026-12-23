package com.smartmessenger.repository;

import com.smartmessenger.model.GroupPoll;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.Pageable;
import java.util.*;

public interface GroupPollRepository extends JpaRepository<GroupPoll, Long> {
    @Query("select p from GroupPoll p join fetch p.creator where p.conversation.id = :conversationId order by p.id desc")
    List<GroupPoll> list(Long conversationId, Pageable pageable);
    Optional<GroupPoll> findByIdAndConversationId(Long id, Long conversationId);
}

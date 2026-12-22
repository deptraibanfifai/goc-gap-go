package com.smartmessenger.repository;

import com.smartmessenger.model.AiMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AiMessageRepository extends JpaRepository<AiMessage, Long> {
    List<AiMessage> findByUserIdOrderByCreatedAtAscIdAsc(Long userId);
    List<AiMessage> findTop16ByUserIdOrderByCreatedAtDescIdDesc(Long userId);
    void deleteByUserId(Long userId);
}

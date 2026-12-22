package com.smartmessenger.repository;

import com.smartmessenger.model.Story;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface StoryRepository extends JpaRepository<Story, Long> {
    List<Story> findByOwner_IdInAndExpiresAtAfterOrderByCreatedAtAsc(List<Long> ownerIds, LocalDateTime now);
    List<Story> findByExpiresAtLessThanEqual(LocalDateTime now);
}

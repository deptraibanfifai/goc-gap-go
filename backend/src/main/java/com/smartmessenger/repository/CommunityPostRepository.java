package com.smartmessenger.repository;

import com.smartmessenger.model.CommunityPost;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CommunityPostRepository extends JpaRepository<CommunityPost, Long> {
    List<CommunityPost> findAllByOrderByCreatedAtDescIdDesc(Pageable page);
    List<CommunityPost> findByAuthor_IdOrderByCreatedAtDescIdDesc(Long authorId, Pageable page);
}

package com.smartmessenger.repository;
import com.smartmessenger.model.UserReport;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.*;
import java.time.LocalDateTime;
import java.util.Optional;
public interface UserReportRepository extends JpaRepository<UserReport, Long> {
    Page<UserReport> findByStatus(UserReport.Status status, Pageable pageable);
    long countByReporterIdAndCreatedAtAfter(Long reporterId, LocalDateTime since);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from UserReport r where r.id = :id")
    Optional<UserReport> findForReview(@Param("id") Long id);
}

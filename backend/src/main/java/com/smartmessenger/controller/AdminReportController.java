package com.smartmessenger.controller;
import com.smartmessenger.dto.UserReportDto;
import com.smartmessenger.service.ReportService;
import com.smartmessenger.security.UserDetailsImpl;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.data.domain.Page;
@RestController @RequestMapping("/api/admin/reports") @RequiredArgsConstructor
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminReportController {
    private final ReportService reports;
    @GetMapping public Page<UserReportDto> list(@AuthenticationPrincipal UserDetailsImpl actor,
        @RequestParam(defaultValue="OPEN") String status, @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return reports.list(actor.getId(), status, page, size);
    }
    @PutMapping("/{id}") public UserReportDto decide(@AuthenticationPrincipal UserDetailsImpl actor, @PathVariable Long id, @RequestBody UserReportDto.Decision body) {
        return reports.decide(actor.getId(), id, body);
    }
}

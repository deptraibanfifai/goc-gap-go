package com.smartmessenger.service;

import com.smartmessenger.dto.PlaylistTrackDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PlaylistService {
    private final PlaylistTrackRepository tracks;
    private final PlaylistVoteRepository votes;
    private final ConversationRepository conversations;
    private final ConversationMemberRepository members;
    private final UserRepository users;
    private final ChatService chats;

    // Read committed makes checks after the group lock see preceding writes.
    private Conversation requireGroup(Long id, Long actor, boolean lock) {
        chats.requireMember(id, actor);
        var conversation = (lock ? conversations.findForPlaylist(id) : conversations.findById(id))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (conversation.getType() != ConversationType.GROUP)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Playlist dùng cho nhóm trò chuyện");
        return conversation;
    }

    private boolean isOwner(Long conversationId, Long actor) {
        return members.findByConversationIdAndUserId(conversationId, actor)
                .map(member -> member.getRole() == MemberRole.OWNER).orElse(false);
    }

    @Transactional(readOnly = true)
    public List<PlaylistTrackDto> list(Long id, Long actor) {
        requireGroup(id, actor, false);
        boolean owner = isOwner(id, actor);
        Map<Long, PlaylistVoteRepository.Summary> totals = votes.summarize(id, actor).stream()
                .collect(Collectors.toMap(PlaylistVoteRepository.Summary::getTrackId, Function.identity()));
        return tracks.list(id, PageRequest.of(0, 100)).stream().map(track -> {
            var summary = totals.get(track.getId());
            return new PlaylistTrackDto(track.getId(), track.getTitle(), track.getUrl(), track.getProvider(),
                    track.getAddedBy().getId(), track.getAddedBy().getFullName(),
                    summary == null ? 0 : summary.getVotes(), summary != null && summary.getVoted() > 0,
                    owner || actor.equals(track.getAddedBy().getId()));
        }).sorted(Comparator.comparingLong(PlaylistTrackDto::votes).reversed()).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void add(Long id, Long actor, String title, String url) {
        var conversation = requireGroup(id, actor, true);
        var link = MusicLink.parse(url);
        if (title == null || title.isBlank() || title.trim().length() > 120)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên bài hát cần có 1–120 ký tự");
        if (tracks.existsByConversationIdAndUrl(id, link.url()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bài hát đã có trong playlist");
        if (tracks.countByConversationId(id) >= 100)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Playlist đã có 100 bài. Hãy xóa bớt trước khi thêm.");
        tracks.save(PlaylistTrack.builder().conversation(conversation).addedBy(users.getReferenceById(actor))
                .title(title.trim()).url(link.url()).provider(link.provider()).createdAt(LocalDateTime.now()).build());
    }

    private PlaylistTrack requireTrack(Long conversationId, Long trackId) {
        return tracks.findByIdAndConversationId(trackId, conversationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bài hát đã được xóa"));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void vote(Long id, Long actor, Long trackId, boolean selected) {
        // Serialize group changes so repeated votes and concurrent additions stay unique.
        requireGroup(id, actor, true);
        var track = requireTrack(id, trackId);
        if (selected) {
            if (!votes.existsByTrackIdAndUserId(trackId, actor))
                votes.save(PlaylistVote.builder().track(track).user(users.getReferenceById(actor)).build());
        } else votes.deleteByTrackIdAndUserId(trackId, actor);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void remove(Long id, Long actor, Long trackId) {
        requireGroup(id, actor, true);
        var track = requireTrack(id, trackId);
        if (!actor.equals(track.getAddedBy().getId()) && !isOwner(id, actor))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ người thêm bài hoặc trưởng nhóm được xóa");
        tracks.delete(track);
    }
}

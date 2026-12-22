package com.smartmessenger.service;

import com.smartmessenger.dto.StoryDto;
import com.smartmessenger.model.Friendship;
import com.smartmessenger.model.FriendshipStatus;
import com.smartmessenger.model.Story;
import com.smartmessenger.model.User;
import com.smartmessenger.repository.FriendshipRepository;
import com.smartmessenger.repository.StoryRepository;
import com.smartmessenger.repository.UserRepository;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class StoryService {
    private static final int MAX_IMAGES = 10;
    private static final int MAX_CAPTION_LENGTH = 2000;

    private final StoryRepository storyRepository;
    private final UserRepository userRepository;
    private final FriendshipRepository friendshipRepository;
    private final StoryMediaStorage mediaStorage;

    public StoryService(StoryRepository storyRepository, UserRepository userRepository,
                        FriendshipRepository friendshipRepository, StoryMediaStorage mediaStorage) {
        this.storyRepository = storyRepository;
        this.userRepository = userRepository;
        this.friendshipRepository = friendshipRepository;
        this.mediaStorage = mediaStorage;
    }

    @Transactional
    public StoryDto create(Long actorId, List<MultipartFile> files, String caption) throws IOException {
        if (files == null || files.isEmpty() || files.size() > MAX_IMAGES)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chọn từ 1 đến 10 ảnh");
        String normalizedCaption = caption == null ? "" : caption.trim();
        if (normalizedCaption.length() > MAX_CAPTION_LENGTH)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Caption tối đa 2000 ký tự");

        User owner = userRepository.findById(actorId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        LocalDateTime createdAt = LocalDateTime.now();
        Story story = storyRepository.save(Story.builder()
                .owner(owner)
                .caption(normalizedCaption)
                .createdAt(createdAt)
                .expiresAt(createdAt.plusHours(24))
                .mediaIds(new ArrayList<>())
                .build());
        List<String> mediaIds = new ArrayList<>();
        try {
            for (MultipartFile file : files) mediaIds.add(mediaStorage.store(story.getId(), file));
            story.setMediaIds(mediaIds);
            return toDto(storyRepository.save(story));
        } catch (IOException | RuntimeException error) {
            try {
                mediaStorage.deleteStory(story.getId(), mediaIds);
            } catch (IOException cleanupError) {
                error.addSuppressed(cleanupError);
            }
            throw error;
        }
    }

    @Transactional(readOnly = true)
    public List<StoryDto> feed(Long actorId) {
        Set<Long> ownerIds = new LinkedHashSet<>();
        ownerIds.add(actorId);
        for (Friendship friendship : friendshipRepository.findByUserLow_IdOrUserHigh_Id(actorId, actorId)) {
            if (friendship.getStatus() == FriendshipStatus.ACCEPTED) {
                User friend = friendship.getUserLow().getId().equals(actorId)
                        ? friendship.getUserHigh() : friendship.getUserLow();
                ownerIds.add(friend.getId());
            }
        }
        return storyRepository.findByOwner_IdInAndExpiresAtAfterOrderByCreatedAtAsc(
                        new ArrayList<>(ownerIds), LocalDateTime.now())
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public ResponseEntity<Resource> readMedia(Long actorId, Long storyId, String mediaId) throws IOException {
        Story story = storyRepository.findById(storyId)
                .filter(item -> item.getExpiresAt().isAfter(LocalDateTime.now()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!story.getMediaIds().contains(mediaId) || !canView(actorId, story.getOwner().getId()))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return mediaStorage.read(storyId, mediaId);
    }

    @Scheduled(fixedDelay = 60 * 60 * 1000L)
    @Transactional
    public void removeExpiredStories() {
        for (Story story : storyRepository.findByExpiresAtLessThanEqual(LocalDateTime.now())) {
            try {
                mediaStorage.deleteStory(story.getId(), story.getMediaIds());
            } catch (IOException error) {
                throw new UncheckedIOException("Could not delete expired story media", error);
            }
            storyRepository.delete(story);
        }
    }

    private boolean canView(Long actorId, Long ownerId) {
        if (actorId.equals(ownerId)) return true;
        Long lowId = Math.min(actorId, ownerId);
        Long highId = Math.max(actorId, ownerId);
        return friendshipRepository.existsByUserLow_IdAndUserHigh_IdAndStatus(
                lowId, highId, FriendshipStatus.ACCEPTED);
    }

    private StoryDto toDto(Story story) {
        User owner = story.getOwner();
        return new StoryDto(
                story.getId(),
                owner.getId(),
                owner.getUsername(),
                owner.getFullName(),
                owner.getAvatarUrl(),
                story.getCaption(),
                story.getMediaIds().stream()
                        .map(id -> "/api/stories/" + story.getId() + "/media/" + id)
                        .toList(),
                story.getCreatedAt(),
                story.getExpiresAt());
    }
}

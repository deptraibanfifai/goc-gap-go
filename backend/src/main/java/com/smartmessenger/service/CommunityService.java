package com.smartmessenger.service;

import com.smartmessenger.dto.CommunityCommentDto;
import com.smartmessenger.dto.CommunityPostDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Comparator;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import java.time.Duration;
import java.time.LocalDateTime;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;

@Service
@RequiredArgsConstructor
public class CommunityService {
    private final CommunityPostRepository posts;
    private final CommunityCommentRepository comments;
    private final CommunityLikeRepository likes;
    private final FriendshipRepository friendships;
    private final UserRepository users;
    private final CommunityMediaStorage media;
    private final MeetingProfileRepository profiles;

    private User member(Long id) {
        return users.findById(id).filter(user -> user.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản không được tham gia cộng đồng"));
    }

    private CommunityPost post(Long id) {
        return posts.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài viết"));
    }

    private boolean blocked(Long a, Long b) {
        return !a.equals(b) && friendships.existsByUserLow_IdAndUserHigh_IdAndStatus(
                Math.min(a, b), Math.max(a, b), FriendshipStatus.BLOCKED);
    }

    private void canInteract(Long viewer, CommunityPost post) {
        if (blocked(viewer, post.getAuthor().getId()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không thể tương tác với thành viên này");
    }

    private CommunityPostDto toPost(CommunityPost post, Long viewer) {
        User author = post.getAuthor();
        String myReaction = likes.findByPost_IdAndUser_Id(post.getId(), viewer)
                .map(reaction -> reaction.getType() == null ? ReactionType.LIKE.name() : reaction.getType().name())
                .orElse(null);
        return new CommunityPostDto(post.getId(), author.getId(), author.getFullName(), author.getUsername(),
                author.getAvatarUrl(), post.getContent(), post.getCreatedAt(),
                likes.countByPost_Id(post.getId()), comments.countByPost_Id(post.getId()),
                myReaction != null, post.getMediaUrl(), post.getMediaType(), post.getUpdatedAt(), myReaction,
                author.getRole().name());
    }

    @Transactional(readOnly = true)
    public List<CommunityPostDto> feed(Long viewer, int page) {
        member(viewer);
        int safePage = Math.max(0, page);
        // Rerank a small, recent pool. Older pages keep chronological access to the full archive.
        if (safePage >= 10) return posts.findAllByOrderByCreatedAtDescIdDesc(PageRequest.of(safePage, 10)).stream()
                .filter(post -> post.getAuthor().getStatus() == UserStatus.ACTIVE
                        && !blocked(viewer, post.getAuthor().getId()))
                .map(post -> toPost(post, viewer)).toList();
        Set<String> interests = profiles.findById(viewer).map(MeetingProfile::getInterests).stream()
                .filter(value -> value != null && !value.isBlank())
                .flatMap(value -> Arrays.stream(value.toLowerCase(Locale.ROOT).split(",")))
                .map(String::trim).filter(value -> value.length() >= 2).collect(Collectors.toSet());
        LocalDateTime now = LocalDateTime.now();
        List<CommunityPost> ranked = posts.findAllByOrderByCreatedAtDescIdDesc(PageRequest.of(0, 100)).stream()
                .filter(post -> post.getAuthor().getStatus() == UserStatus.ACTIVE
                        && !blocked(viewer, post.getAuthor().getId()))
                .sorted(Comparator.comparingDouble((CommunityPost post) ->
                        recommendationScore(post, interests, now)).reversed().thenComparing(CommunityPost::getId, Comparator.reverseOrder()))
                .toList();
        return ranked.stream().skip((long) safePage * 10).limit(10).map(post -> toPost(post, viewer)).toList();
    }

    private double recommendationScore(CommunityPost post, Set<String> interests, LocalDateTime now) {
        long hours = Math.max(0, Duration.between(post.getCreatedAt(), now).toHours());
        double recency = 40.0 / (1 + hours / 24.0);
        String content = post.getContent() == null ? "" : post.getContent().toLowerCase(Locale.ROOT);
        long overlap = interests.stream().filter(content::contains).limit(3).count();
        double engagement = Math.min(12, likes.countByPost_Id(post.getId()) + comments.countByPost_Id(post.getId()) * 2);
        // Editorial posts from the admin are visible to everyone, with a bounded boost.
        double editorial = post.getAuthor().getRole() == Role.ROLE_ADMIN ? 8 : 0;
        return recency + overlap * 7 + engagement + editorial;
    }

    @Transactional
    public CommunityPostDto create(Long viewer, String text) {
        User author = member(viewer);
        String content = validate(text, 2000);
        return toPost(posts.saveAndFlush(CommunityPost.builder().author(author).content(content).build()), viewer);
    }

    @Transactional
    public CommunityPostDto createWithMedia(Long viewer, String text, MultipartFile file) throws IOException {
        User author = member(viewer);
        String content = text == null ? "" : text.trim();
        if (content.length() > 2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bài viết tối đa 2000 ký tự");
        String url = media.store(file);
        try {
            return toPost(posts.saveAndFlush(CommunityPost.builder().author(author).content(content)
                    .mediaUrl(url).mediaType(url.endsWith(".mp4") || url.endsWith(".webm") ? "VIDEO" : "IMAGE").build()), viewer);
        } catch (RuntimeException e) { media.delete(url); throw e; }
    }

    @Transactional
    public CommunityPostDto edit(Long viewer, Long id, String text) {
        CommunityPost post = post(id);
        if (!post.getAuthor().getId().equals(viewer))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ tác giả được sửa bài viết");
        String content = text == null ? "" : text.trim();
        if (content.length() > 2000 || (content.isBlank() && post.getMediaUrl() == null))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bài viết phải có nội dung và tối đa 2000 ký tự");
        post.setContent(content);
        return toPost(posts.saveAndFlush(post), viewer);
    }

    @Transactional(readOnly = true)
    public List<CommunityPostDto> postsByAuthor(Long viewer, Long authorId, int page) {
        member(viewer);
        User author = users.findById(authorId).filter(u -> u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (blocked(viewer, author.getId())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return posts.findByAuthor_IdOrderByCreatedAtDescIdDesc(authorId, PageRequest.of(Math.max(0, page), 10))
                .stream().map(post -> toPost(post, viewer)).toList();
    }

    @Transactional
    public void delete(Long viewer, Long id) {
        CommunityPost post = post(id);
        if (!post.getAuthor().getId().equals(viewer))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ tác giả được xóa bài viết");
        likes.deleteByPost_Id(id);
        comments.deleteByPost_Id(id);
        posts.delete(post);
        media.delete(post.getMediaUrl());
    }

    @Transactional
    public CommunityPostDto like(Long viewer, Long id) {
        return react(viewer, id, ReactionType.LIKE);
    }

    @Transactional
    public CommunityPostDto react(Long viewer, Long id, ReactionType type) {
        User member = member(viewer);
        CommunityPost post = post(id);
        canInteract(viewer, post);
        var existing = likes.findByPost_IdAndUser_Id(id, viewer);
        if (existing.isPresent()) {
            existing.get().setType(type);
            likes.save(existing.get());
        } else {
            try {
                likes.saveAndFlush(CommunityLike.builder().post(post).user(member).type(type).build());
            } catch (DataIntegrityViolationException collision) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Lượt thích đã được cập nhật");
            }
        }
        return toPost(post, viewer);
    }

    @Transactional
    public CommunityPostDto unlike(Long viewer, Long id) {
        member(viewer);
        CommunityPost post = post(id);
        canInteract(viewer, post);
        likes.findByPost_IdAndUser_Id(id, viewer).ifPresent(likes::delete);
        return toPost(post, viewer);
    }

    @Transactional(readOnly = true)
    public List<CommunityCommentDto> listComments(Long viewer, Long postId, int page) {
        member(viewer);
        CommunityPost post = post(postId);
        canInteract(viewer, post);
        return comments.findByPost_IdOrderByCreatedAtDescIdDesc(postId, PageRequest.of(Math.max(0, page), 20))
                .stream().filter(comment -> comment.getAuthor().getStatus() == UserStatus.ACTIVE
                        && !blocked(viewer, comment.getAuthor().getId()))
                .map(this::toComment).toList();
    }

    @Transactional
    public CommunityCommentDto comment(Long viewer, Long postId, String text) {
        User member = member(viewer);
        CommunityPost post = post(postId);
        canInteract(viewer, post);
        return toComment(comments.saveAndFlush(CommunityComment.builder()
                .post(post).author(member).content(validate(text, 500)).build()));
    }

    @Transactional
    public void deleteComment(Long viewer, Long postId, Long commentId) {
        member(viewer);
        CommunityComment comment = comments.findById(commentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bình luận"));
        if (!comment.getPost().getId().equals(postId))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Bình luận không thuộc bài viết");
        if (!comment.getAuthor().getId().equals(viewer)
                && !comment.getPost().getAuthor().getId().equals(viewer))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền xóa bình luận");
        comments.delete(comment);
    }

    private CommunityCommentDto toComment(CommunityComment comment) {
        User author = comment.getAuthor();
        return new CommunityCommentDto(comment.getId(), author.getId(), author.getFullName(),
                author.getAvatarUrl(), comment.getContent(), comment.getCreatedAt());
    }

    private String validate(String content, int max) {
        if (content == null || content.isBlank() || content.length() > max)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung phải có 1–" + max + " ký tự");
        return content.trim();
    }
}

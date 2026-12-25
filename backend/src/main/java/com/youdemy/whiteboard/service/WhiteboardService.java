package com.youdemy.whiteboard.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.youdemy.common.exception.BadRequestException;
import com.youdemy.common.exception.ConflictException;
import com.youdemy.common.exception.ResourceNotFoundException;
import com.youdemy.user.repository.UserRepository;
import com.youdemy.whiteboard.dto.CreateWhiteboardRequest;
import com.youdemy.whiteboard.dto.PatchWhiteboardRequest;
import com.youdemy.whiteboard.dto.UpdateWhiteboardRequest;
import com.youdemy.whiteboard.dto.WhiteboardDto;
import com.youdemy.whiteboard.dto.WhiteboardSummaryDto;
import com.youdemy.whiteboard.entity.WhiteboardEntity;
import com.youdemy.whiteboard.repository.WhiteboardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WhiteboardService {

    static final String DEFAULT_TITLE = "Untitled Whiteboard";
    static final int MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final WhiteboardRepository whiteboardRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public List<WhiteboardSummaryDto> listWhiteboards(UUID userId, String q, String sort) {
        String pattern = toLikePattern(q);
        Sort resolvedSort = resolveSort(sort);
        List<WhiteboardEntity> boards = pattern.isEmpty()
                ? whiteboardRepository.findAllByUserId(userId, resolvedSort)
                : whiteboardRepository.searchByUserId(userId, pattern, resolvedSort);
        return boards.stream().map(this::toSummaryDto).toList();
    }

    public WhiteboardDto getWhiteboard(UUID userId, UUID whiteboardId) {
        return toDto(requireOwned(userId, whiteboardId));
    }

    @Transactional
    public WhiteboardDto createWhiteboard(UUID userId, CreateWhiteboardRequest request) {
        WhiteboardEntity board = new WhiteboardEntity();
        board.setUser(userRepository.getReferenceById(userId));
        board.setTitle(normalizeTitleOrDefault(request != null ? request.title() : null));
        board.setDocumentData(emptyDocument());
        board.setFavorite(false);
        return toDto(whiteboardRepository.saveAndFlush(board));
    }

    @Transactional
    public WhiteboardDto updateWhiteboard(UUID userId, UUID whiteboardId, UpdateWhiteboardRequest request) {
        WhiteboardEntity board = requireOwned(userId, whiteboardId);
        if (request.expectedVersion() != null && !request.expectedVersion().equals(board.getVersion())) {
            throw new ConflictException(
                    "This whiteboard was updated elsewhere. Reload the latest version before saving.");
        }
        if (request.title() != null) {
            board.setTitle(requireNonBlankTitle(request.title()));
        }
        if (request.documentData() != null) {
            validateDocument(request.documentData());
            board.setDocumentData(copyDocument(request.documentData()));
        }
        if (request.thumbnailUrl() != null) {
            String trimmed = request.thumbnailUrl().trim();
            board.setThumbnailUrl(trimmed.isEmpty() ? null : trimmed);
        }
        return toDto(whiteboardRepository.saveAndFlush(board));
    }

    @Transactional
    public WhiteboardDto patchWhiteboard(UUID userId, UUID whiteboardId, PatchWhiteboardRequest request) {
        WhiteboardEntity board = requireOwned(userId, whiteboardId);
        if (request.title() != null) {
            board.setTitle(requireNonBlankTitle(request.title()));
        }
        if (request.isFavorite() != null) {
            board.setFavorite(request.isFavorite());
        }
        if (request.thumbnailUrl() != null) {
            String trimmed = request.thumbnailUrl().trim();
            board.setThumbnailUrl(trimmed.isEmpty() ? null : trimmed);
        }
        return toDto(whiteboardRepository.saveAndFlush(board));
    }

    @Transactional
    public WhiteboardDto duplicateWhiteboard(UUID userId, UUID whiteboardId) {
        WhiteboardEntity source = requireOwned(userId, whiteboardId);
        WhiteboardEntity copy = new WhiteboardEntity();
        copy.setUser(userRepository.getReferenceById(userId));
        copy.setTitle(buildCopyTitle(source.getTitle()));
        copy.setDocumentData(copyDocument(source.getDocumentData()));
        copy.setThumbnailUrl(source.getThumbnailUrl());
        copy.setFavorite(false);
        return toDto(whiteboardRepository.saveAndFlush(copy));
    }

    @Transactional
    public void deleteWhiteboard(UUID userId, UUID whiteboardId) {
        WhiteboardEntity board = requireOwned(userId, whiteboardId);
        whiteboardRepository.delete(board);
    }

    private WhiteboardEntity requireOwned(UUID userId, UUID whiteboardId) {
        return whiteboardRepository.findByIdAndUserId(whiteboardId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Whiteboard not found."));
    }

    private String normalizeTitleOrDefault(String rawTitle) {
        if (rawTitle == null || rawTitle.trim().isEmpty()) {
            return DEFAULT_TITLE;
        }
        return truncateTitle(rawTitle.trim());
    }

    private String requireNonBlankTitle(String rawTitle) {
        String trimmed = rawTitle.trim();
        if (trimmed.isEmpty()) {
            throw new BadRequestException("Whiteboard title cannot be blank.");
        }
        return truncateTitle(trimmed);
    }

    private String buildCopyTitle(String sourceTitle) {
        String base = normalizeTitleOrDefault(sourceTitle);
        String suffix = " (Copy)";
        int maxBaseLength = 255 - suffix.length();
        String trimmedBase = base.length() > maxBaseLength ? base.substring(0, maxBaseLength).trim() : base;
        return trimmedBase + suffix;
    }

    private String truncateTitle(String title) {
        return title.length() <= 255 ? title : title.substring(0, 255);
    }

    private Map<String, Object> emptyDocument() {
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("schemaVersion", 1);
        doc.put("elements", List.of());
        doc.put("appState", Map.of());
        doc.put("files", Map.of());
        return doc;
    }

    private Map<String, Object> copyDocument(Map<String, Object> source) {
        if (source == null || source.isEmpty()) {
            return emptyDocument();
        }
        try {
            byte[] serialized = objectMapper.writeValueAsBytes(source);
            return objectMapper.readValue(serialized, MAP_TYPE);
        } catch (Exception ex) {
            throw new BadRequestException("Invalid whiteboard document payload.");
        }
    }

    private void validateDocument(Map<String, Object> documentData) {
        if (documentData.isEmpty()) {
            return;
        }
        Object schemaVersion = documentData.get("schemaVersion");
        if (schemaVersion != null && (!(schemaVersion instanceof Number version)
                || version.longValue() <= 0 || version.doubleValue() != version.longValue())) {
            throw new BadRequestException("Invalid whiteboard document schemaVersion.");
        }
        if (documentData.containsKey("elements") && !(documentData.get("elements") instanceof List<?>)) {
            throw new BadRequestException("Invalid whiteboard document elements.");
        }
        if (documentData.containsKey("appState") && !(documentData.get("appState") instanceof Map<?, ?>)) {
            throw new BadRequestException("Invalid whiteboard document appState.");
        }
        if (documentData.containsKey("files") && !(documentData.get("files") instanceof Map<?, ?>)) {
            throw new BadRequestException("Invalid whiteboard document files.");
        }
        try {
            String json = objectMapper.writeValueAsString(documentData);
            if (json.getBytes(StandardCharsets.UTF_8).length > MAX_DOCUMENT_BYTES) {
                throw new BadRequestException("Whiteboard document exceeds the maximum allowed size.");
            }
        } catch (JsonProcessingException ex) {
            throw new BadRequestException("Invalid whiteboard document payload.");
        }
    }

    private String toLikePattern(String q) {
        if (q == null || q.trim().isEmpty()) {
            return "";
        }
        String escaped = q.trim().toLowerCase()
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }

    private Sort resolveSort(String sort) {
        if (sort == null) {
            return Sort.by(Sort.Direction.DESC, "updatedAt");
        }
        return switch (sort) {
            case "updated_asc" -> Sort.by(Sort.Direction.ASC, "updatedAt");
            case "created_desc" -> Sort.by(Sort.Direction.DESC, "createdAt");
            case "created_asc" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "title_asc" -> Sort.by(Sort.Direction.ASC, "title");
            default -> Sort.by(Sort.Direction.DESC, "updatedAt");
        };
    }

    private WhiteboardSummaryDto toSummaryDto(WhiteboardEntity entity) {
        return new WhiteboardSummaryDto(
                entity.getId(),
                entity.getTitle(),
                entity.getThumbnailUrl(),
                entity.isFavorite(),
                entity.getVersion() != null ? entity.getVersion() : 0L,
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }

    private WhiteboardDto toDto(WhiteboardEntity entity) {
        return new WhiteboardDto(
                entity.getId(),
                entity.getTitle(),
                entity.getDocumentData() != null ? entity.getDocumentData() : emptyDocument(),
                entity.getThumbnailUrl(),
                entity.isFavorite(),
                entity.getVersion() != null ? entity.getVersion() : 0L,
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}

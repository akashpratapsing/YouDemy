package com.youdemy.notes.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.youdemy.common.exception.BadRequestException;
import com.youdemy.common.exception.ConflictException;
import com.youdemy.common.exception.ResourceNotFoundException;
import com.youdemy.notes.dto.CreateNoteRequest;
import com.youdemy.notes.dto.NoteDto;
import com.youdemy.notes.dto.NoteSourceDto;
import com.youdemy.notes.dto.NoteSummaryDto;
import com.youdemy.notes.dto.SaveNoteRequest;
import com.youdemy.notes.dto.UpdateNoteRequest;
import com.youdemy.notes.entity.NoteEntity;
import com.youdemy.notes.entity.NoteSourceType;
import com.youdemy.notes.repository.NoteRepository;
import com.youdemy.playlist.entity.PlaylistEntity;
import com.youdemy.playlist.service.PlaylistAccessService;
import com.youdemy.user.repository.UserRepository;
import com.youdemy.video.entity.VideoEntity;
import com.youdemy.video.repository.VideoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoteService {

    private static final int MAX_TITLE = 255;
    private static final String DEFAULT_DOC = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\"}]}";

    private final NoteRepository noteRepository;
    private final PlaylistAccessService accessService;
    private final UserRepository userRepository;
    private final VideoRepository videoRepository;
    private final ObjectMapper objectMapper;

    public NoteDto getVideoNote(UUID userId, UUID videoId) {
        accessService.requireOwnedVideo(userId, videoId);
        return noteRepository.findDetailByUserIdAndVideoId(userId, videoId)
                .map(this::toDto)
                .orElse(NoteDto.emptyVideo(videoId));
    }

    public Page<NoteSummaryDto> listNotes(UUID userId, String filter, String q, String sort, int page, int size) {
        NoteSourceType type = switch (filter == null ? "all" : filter.toLowerCase(Locale.ROOT)) {
            case "all", "recent", "" -> null;
            case "standalone" -> NoteSourceType.STANDALONE;
            case "video" -> NoteSourceType.VIDEO;
            default -> throw new BadRequestException("Invalid notes filter.");
        };
        String sortKey = sort == null ? "updated_desc" : sort;
        Sort s = switch (sortKey) {
            case "updated_asc" -> Sort.by(Sort.Direction.ASC, "updatedAt");
            case "created_desc" -> Sort.by(Sort.Direction.DESC, "createdAt");
            case "created_asc" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "title_asc" -> Sort.by(Sort.Direction.ASC, "title").and(Sort.by(Sort.Direction.DESC, "updatedAt"));
            case "updated_desc", "recent" -> Sort.by(Sort.Direction.DESC, "updatedAt");
            default -> Sort.by(Sort.Direction.DESC, "updatedAt");
        };
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), s);
        String query = q == null ? "" : q.trim();
        return noteRepository.search(userId, type, query, pageable).map(this::toSummary);
    }

    public NoteDto getNote(UUID userId, UUID noteId) {
        return toDto(requireOwnedNote(userId, noteId));
    }

    @Transactional
    public NoteDto createNote(UUID userId, CreateNoteRequest request) {
        NoteSourceType sourceType = request.sourceType() == null ? NoteSourceType.STANDALONE : request.sourceType();
        NoteEntity note = new NoteEntity();
        note.setUser(userRepository.getReferenceById(userId));
        note.setTitle(normalizeTitle(request.title()));
        note.setContent(normalizeContent(request.content()));
        note.setContentFormat("JSON");

        if (sourceType == NoteSourceType.VIDEO) {
            if (request.videoId() == null) {
                throw new BadRequestException("videoId is required for video notes.");
            }
            VideoEntity video = accessService.requireOwnedVideoEntity(userId, request.videoId());
            applyVideoSource(note, video);
            noteRepository.findByUserIdAndVideoId(userId, video.getId()).ifPresent(existing -> {
                throw new ConflictException("A note for this video already exists.");
            });
        } else {
            note.setSourceType(NoteSourceType.STANDALONE);
        }

        if (note.getTitle().isBlank()) {
            note.setTitle(defaultTitle(note));
        }
        NoteEntity saved = noteRepository.saveAndFlush(note);
        return toDto(saved);
    }

    @Transactional
    public NoteDto updateNote(UUID userId, UUID noteId, UpdateNoteRequest request) {
        NoteEntity note = requireOwnedNote(userId, noteId);
        verifyVersion(note, request.version());
        if (request.title() != null) {
            note.setTitle(normalizeTitle(request.title()));
        }
        if (request.content() != null) {
            note.setContent(normalizeContent(request.content()));
            note.setContentFormat(detectFormat(request.content()));
        }
        if (note.getTitle().isBlank()) {
            note.setTitle(defaultTitle(note));
        }
        try {
            return toDto(noteRepository.saveAndFlush(note));
        } catch (OptimisticLockingFailureException ex) {
            throw new ConflictException("This note was changed elsewhere. Refresh and try again.");
        }
    }

    /** Compatibility endpoint used by the learning page. */
    @Transactional
    public NoteDto saveVideoNote(UUID userId, UUID videoId, SaveNoteRequest request) {
        VideoEntity video = accessService.requireOwnedVideoEntity(userId, videoId);
        String content = request.content() == null ? "" : request.content();
        String title = request.title();
        NoteEntity existing = noteRepository.findDetailByUserIdAndVideoId(userId, videoId).orElse(null);

        if (isBlankContent(content) && (title == null || title.isBlank())) {
            if (existing != null) {
                verifyVersion(existing, request.version());
                noteRepository.delete(existing);
            }
            return NoteDto.emptyVideo(videoId);
        }

        try {
            NoteEntity note;
            if (existing == null) {
                if (request.version() != null && request.version() != 0) {
                    throw new ConflictException("This note was changed elsewhere. Refresh and try again.");
                }
                note = new NoteEntity();
                note.setUser(userRepository.getReferenceById(userId));
                applyVideoSource(note, video);
            } else {
                verifyVersion(existing, request.version());
                note = existing;
                // keep source snapshots fresh when the note is actively edited from the video page
                if (note.getVideo() != null) {
                    applyVideoSource(note, note.getVideo());
                }
            }
            if (title != null) {
                note.setTitle(normalizeTitle(title));
            }
            if (note.getTitle().isBlank()) {
                note.setTitle(defaultTitle(note, video));
            }
            note.setContent(normalizeContent(content));
            note.setContentFormat(detectFormat(content));
            NoteEntity saved = noteRepository.saveAndFlush(note);
            return toDto(saved);
        } catch (OptimisticLockingFailureException ex) {
            throw new ConflictException("This note was changed elsewhere. Refresh and try again.");
        }
    }

    @Transactional
    public void deleteNote(UUID userId, UUID noteId) {
        NoteEntity note = requireOwnedNote(userId, noteId);
        noteRepository.delete(note);
    }

    @Transactional
    public NoteDto detachSource(UUID userId, UUID noteId) {
        NoteEntity note = requireOwnedNote(userId, noteId);
        detach(note);
        return toDto(noteRepository.saveAndFlush(note));
    }

    @Transactional
    public int detachNotesForPlaylist(UUID userId, UUID playlistId) {
        // Preserve notes; only clear invalid live associations.
        List<NoteEntity> notes = noteRepository.findByUserIdAndPlaylistId(userId, playlistId);
        for (NoteEntity note : notes) {
            detach(note);
        }
        if (!notes.isEmpty()) {
            noteRepository.saveAll(notes);
        }
        return notes.size();
    }

    private void detach(NoteEntity note) {
        if (note.getSourceType() == NoteSourceType.VIDEO) {
            // Keep snapshots as historical metadata.
            if (note.getSourceVideoTitle() == null && note.getVideo() != null) {
                note.setSourceVideoTitle(note.getVideo().getTitle());
            }
            if (note.getSourcePlaylistTitle() == null && note.getVideo() != null && note.getVideo().getPlaylist() != null) {
                note.setSourcePlaylistTitle(note.getVideo().getPlaylist().getTitle());
            }
        }
        note.setVideo(null);
        note.setSourcePlaylist(null);
        note.setSourceType(NoteSourceType.STANDALONE);
    }

    private void applyVideoSource(NoteEntity note, VideoEntity video) {
        PlaylistEntity playlist = video.getPlaylist();
        note.setSourceType(NoteSourceType.VIDEO);
        note.setVideo(video);
        note.setSourcePlaylist(playlist);
        note.setSourceVideoTitle(video.getTitle());
        note.setSourcePlaylistTitle(playlist != null ? playlist.getTitle() : null);
    }

    private NoteEntity requireOwnedNote(UUID userId, UUID noteId) {
        return noteRepository.findDetailByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Note not found."));
    }

    private void verifyVersion(NoteEntity note, Long expectedVersion) {
        if (expectedVersion != null && !expectedVersion.equals(note.getVersion())) {
            throw new ConflictException("This note was changed elsewhere. Refresh and try again.");
        }
    }

    private String normalizeTitle(String title) {
        if (title == null) return "";
        String normalized = title.trim();
        if (normalized.length() > MAX_TITLE) {
            normalized = normalized.substring(0, MAX_TITLE).trim();
        }
        return normalized;
    }

    private String normalizeContent(String content) {
        if (content == null || content.isBlank()) return DEFAULT_DOC;
        String trimmed = content.trim();
        // Accept structured JSON doc; otherwise store as legacy/HTML content.
        if (trimmed.startsWith("{") && trimmed.contains("\"type\"")) {
            try {
                JsonNode node = objectMapper.readTree(trimmed);
                if (node.has("type")) {
                    return objectMapper.writeValueAsString(node);
                }
            } catch (JsonProcessingException ignored) {
                // fall through and store as-is (legacy HTML)
            }
        }
        if (trimmed.length() > 500_000) {
            throw new BadRequestException("The note is too large.");
        }
        return trimmed;
    }

    private String detectFormat(String content) {
        if (content == null) return "JSON";
        String trimmed = content.trim();
        return trimmed.startsWith("{") ? "JSON" : "HTML";
    }

    private boolean isBlankContent(String content) {
        if (content == null || content.isBlank()) return true;
        String trimmed = content.trim();
        if (trimmed.startsWith("{")) {
            try {
                JsonNode node = objectMapper.readTree(trimmed);
                String text = extractText(node).trim();
                return text.isEmpty();
            } catch (JsonProcessingException ignored) {
                return false;
            }
        }
        String plain = trimmed.replaceAll("<[^>]*>", " ").replace("&nbsp;", " ").trim();
        return plain.isEmpty();
    }

    private String defaultTitle(NoteEntity note) {
        if (note.getSourceType() == NoteSourceType.VIDEO && note.getSourceVideoTitle() != null) {
            return normalizeTitle(note.getSourceVideoTitle());
        }
        return "Untitled note";
    }

    private String defaultTitle(NoteEntity note, VideoEntity video) {
        if (note.getTitle() != null && !note.getTitle().isBlank()) return note.getTitle();
        if (video != null && video.getTitle() != null) return normalizeTitle(video.getTitle());
        return "Untitled note";
    }

    private NoteDto toDto(NoteEntity note) {
        return new NoteDto(
                note.getId(),
                note.getTitle(),
                note.getContent(),
                note.getContentFormat(),
                note.getVersion() == null ? 0 : note.getVersion(),
                note.getCreatedAt(),
                note.getUpdatedAt(),
                toSource(note)
        );
    }

    private NoteSummaryDto toSummary(NoteEntity note) {
        return new NoteSummaryDto(
                note.getId(),
                note.getTitle(),
                preview(note),
                note.getContentFormat(),
                note.getVersion() == null ? 0 : note.getVersion(),
                note.getCreatedAt(),
                note.getUpdatedAt(),
                toSource(note)
        );
    }

    private NoteSourceDto toSource(NoteEntity note) {
        UUID videoId = note.getVideo() != null ? note.getVideo().getId() : null;
        UUID playlistId = null;
        if (note.getVideo() != null && note.getVideo().getPlaylist() != null) {
            playlistId = note.getVideo().getPlaylist().getId();
        } else if (note.getSourcePlaylist() != null) {
            playlistId = note.getSourcePlaylist().getId();
        }
        boolean detached = note.getSourceType() == NoteSourceType.STANDALONE
                && (note.getSourceVideoTitle() != null || note.getSourcePlaylistTitle() != null);
        return new NoteSourceDto(
                note.getSourceType(),
                playlistId,
                videoId,
                note.getSourcePlaylistTitle(),
                note.getSourceVideoTitle(),
                detached
        );
    }

    private String preview(NoteEntity note) {
        String text;
        String content = note.getContent() == null ? "" : note.getContent();
        if ("JSON".equals(note.getContentFormat()) || content.trim().startsWith("{")) {
            try {
                text = extractText(objectMapper.readTree(content));
            } catch (JsonProcessingException e) {
                text = content;
            }
        } else {
            text = content.replaceAll("<[^>]*>", " ").replace("&nbsp;", " ");
        }
        text = text.replaceAll("\\s+", " ").trim();
        if (text.length() > 160) return text.substring(0, 157) + "...";
        return text;
    }

    private String extractText(JsonNode node) {
        if (node == null || node.isNull()) return "";
        if (node.has("text")) return node.get("text").asText("");
        if (node.isArray()) {
            StringBuilder sb = new StringBuilder();
            for (JsonNode child : node) {
                String t = extractText(child);
                if (!t.isBlank()) {
                    if (sb.length() > 0) sb.append(' ');
                    sb.append(t);
                }
            }
            return sb.toString();
        }
        if (node.has("content")) {
            return extractText(node.get("content"));
        }
        return "";
    }
}

package com.youdemy.notes.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.youdemy.common.exception.BadRequestException;
import com.youdemy.common.exception.ConflictException;
import com.youdemy.common.exception.ResourceNotFoundException;
import com.youdemy.notes.dto.CreateNoteRequest;
import com.youdemy.notes.dto.NoteDto;
import com.youdemy.notes.dto.NoteGroupDto;
import com.youdemy.notes.dto.NoteSourceDto;
import com.youdemy.notes.dto.NoteSummaryDto;
import com.youdemy.notes.dto.ReorderNoteRequest;
import com.youdemy.notes.dto.ReorderNotesRequest;
import com.youdemy.notes.dto.SaveNoteRequest;
import com.youdemy.notes.dto.UpdateNoteRequest;
import com.youdemy.notes.entity.NoteCollectionEntity;
import com.youdemy.notes.entity.NoteEntity;
import com.youdemy.notes.entity.NoteSourceType;
import com.youdemy.notes.repository.NoteCollectionRepository;
import com.youdemy.notes.repository.NoteRepository;
import com.youdemy.playlist.entity.PlaylistEntity;
import com.youdemy.playlist.repository.UserPlaylistRepository;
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

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoteService {

    private static final int MAX_TITLE = 255;
    private static final String DEFAULT_DOC = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\"}]}";

    private final NoteRepository noteRepository;
    private final NoteCollectionRepository collectionRepository;
    private final NoteCollectionService noteCollectionService;
    private final PlaylistAccessService accessService;
    private final UserPlaylistRepository userPlaylistRepository;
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
            case "playlist" -> NoteSourceType.PLAYLIST;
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

    /** Playlist-scoped list: includes playlist notes and video notes from that playlist. */
    public Page<NoteSummaryDto> listPlaylistNotes(UUID userId, UUID playlistId, String q, String sort, int page, int size) {
        accessService.requireOwnedPlaylist(userId, playlistId);
        String sortKey = (sort == null || sort.isBlank()) ? "position_asc" : sort;
        Sort s = switch (sortKey) {
            case "updated_asc" -> Sort.by(Sort.Direction.ASC, "updatedAt");
            case "created_desc" -> Sort.by(Sort.Direction.DESC, "createdAt");
            case "created_asc" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "title_asc" -> Sort.by(Sort.Direction.ASC, "title").and(Sort.by(Sort.Direction.DESC, "updatedAt"));
            case "updated_desc", "recent" -> Sort.by(Sort.Direction.DESC, "updatedAt");
            case "position_asc" -> Sort.by(Sort.Order.asc("position").nullsLast()).and(Sort.by(Sort.Direction.DESC, "updatedAt"));
            default -> Sort.by(Sort.Order.asc("position").nullsLast()).and(Sort.by(Sort.Direction.DESC, "updatedAt"));
        };
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), s);
        String query = q == null ? "" : q.trim();
        return noteRepository.searchPlaylistNotes(userId, playlistId, query, pageable).map(this::toSummary);
    }

    public List<NoteGroupDto> listNoteGroups(UUID userId, String filter, String q, String sort) {
        NoteSourceType type = switch (filter == null ? "all" : filter.toLowerCase(Locale.ROOT)) {
            case "all", "recent", "" -> null;
            case "standalone" -> NoteSourceType.STANDALONE;
            case "playlist" -> NoteSourceType.PLAYLIST;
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
        String query = q == null ? "" : q.trim();
        List<NoteEntity> notes = noteRepository.searchAll(userId, type, query, s);

        Map<String, List<NoteSummaryDto>> grouped = new LinkedHashMap<>();
        Map<String, String> titles = new LinkedHashMap<>();
        Map<String, UUID> ids = new LinkedHashMap<>();
        List<NoteSummaryDto> standalone = new ArrayList<>();

        for (NoteEntity note : notes) {
            NoteSummaryDto dto = toSummary(note);
            UUID playlistId = dto.source().playlistId();
            boolean isStandaloneGroup = playlistId == null || dto.source().type() == NoteSourceType.STANDALONE;
            if (isStandaloneGroup) {
                standalone.add(dto);
                continue;
            }
            String key = playlistId.toString();
            grouped.computeIfAbsent(key, k -> new ArrayList<>()).add(dto);
            ids.putIfAbsent(key, playlistId);
            titles.putIfAbsent(key, dto.source().playlistTitle() != null && !dto.source().playlistTitle().isBlank()
                    ? dto.source().playlistTitle()
                    : "Untitled playlist");
        }

        List<NoteGroupDto> result = new ArrayList<>();
        for (Map.Entry<String, List<NoteSummaryDto>> entry : grouped.entrySet()) {
            List<NoteSummaryDto> items = entry.getValue();
            items.sort(Comparator
                    .comparing((NoteSummaryDto n) -> n.position() == null ? Integer.MAX_VALUE : n.position())
                    .thenComparing(NoteSummaryDto::updatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                    .thenComparing(NoteSummaryDto::createdAt, Comparator.nullsLast(Comparator.reverseOrder())));
            result.add(new NoteGroupDto(ids.get(entry.getKey()), titles.get(entry.getKey()), false, items.size(), items));
        }

        result.sort(Comparator.comparing((NoteGroupDto g) -> g.notes().stream()
                        .map(NoteSummaryDto::updatedAt)
                        .filter(java.util.Objects::nonNull)
                        .max(Comparator.naturalOrder())
                        .orElse(java.time.Instant.EPOCH),
                Comparator.reverseOrder()).thenComparing(NoteGroupDto::playlistTitle, Comparator.nullsLast(String::compareToIgnoreCase)));

        if (!standalone.isEmpty()) {
            // keep standalone notes in the requested/global sort order (already from query)
            result.add(new NoteGroupDto(null, "Standalone Notes", true, standalone.size(), standalone));
        }
        return result;
    }

    /** Notes directly assigned to a user-owned collection. */
    public Page<NoteSummaryDto> listCollectionNotes(UUID userId, UUID collectionId, String q, String sort,
                                                     int page, int size) {
        requireCollection(userId, collectionId);
        Pageable pageable = notePageable(sort, page, size);
        return noteRepository.searchByCollection(userId, collectionId, normalizeQuery(q), pageable)
                .map(this::toSummary);
    }

    /** Notes that do not belong to any user-owned collection. */
    public Page<NoteSummaryDto> listUnorganizedNotes(UUID userId, String q, String sort, int page, int size) {
        Pageable pageable = notePageable(sort, page, size);
        return noteRepository.searchUnorganized(userId, normalizeQuery(q), pageable)
                .map(this::toSummary);
    }

    /** Changes only the organizational collection; note source and playlist data stay intact. */
    @Transactional
    public NoteDto moveNoteToCollection(UUID userId, UUID noteId, UUID collectionId) {
        NoteEntity note = requireOwnedNote(userId, noteId);
        note.setCollection(collectionId == null ? null : requireCollection(userId, collectionId));
        return toDto(noteRepository.saveAndFlush(note));
    }

    private NoteCollectionEntity requireCollection(UUID userId, UUID collectionId) {
        return collectionRepository.findByIdAndUserId(collectionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Collection not found."));
    }

    private String normalizeQuery(String q) {
        return q == null ? "" : q.trim();
    }

    private Pageable notePageable(String sort, int page, int size) {
        String sortKey = (sort == null || sort.isBlank()) ? "updated_desc" : sort;
        Sort s = switch (sortKey) {
            case "updated_asc" -> Sort.by(Sort.Direction.ASC, "updatedAt");
            case "created_desc" -> Sort.by(Sort.Direction.DESC, "createdAt");
            case "created_asc" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "title_asc" -> Sort.by(Sort.Direction.ASC, "title").and(Sort.by(Sort.Direction.DESC, "updatedAt"));
            default -> Sort.by(Sort.Direction.DESC, "updatedAt");
        };
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), s);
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
        if (request.collectionId() != null) {
            note.setCollection(requireCollection(userId, request.collectionId()));
        }

        if (sourceType == NoteSourceType.VIDEO) {
            if (request.videoId() == null) {
                throw new BadRequestException("videoId is required for video notes.");
            }
            VideoEntity video = accessService.requireOwnedVideoEntity(userId, request.videoId());
            applyVideoSource(note, video);
            noteRepository.findByUserIdAndVideoId(userId, video.getId()).ifPresent(existing -> {
                throw new ConflictException("A note for this video already exists.");
            });
            if (note.getSourcePlaylist() != null) {
                note.setPosition(nextPosition(userId, note.getSourcePlaylist().getId()));
                if (note.getCollection() == null) {
                    note.setCollection(noteCollectionService.ensurePlaylistCollection(userId, note.getSourcePlaylist()));
                }
            }
        } else if (sourceType == NoteSourceType.PLAYLIST) {
            if (request.playlistId() == null) {
                throw new BadRequestException("playlistId is required for playlist notes.");
            }
            PlaylistEntity playlist = accessService.requireOwnedPlaylist(userId, request.playlistId()).getPlaylist();
            applyPlaylistSource(note, playlist);
            note.setPosition(nextPosition(userId, playlist.getId()));
            if (note.getCollection() == null) {
                note.setCollection(noteCollectionService.ensurePlaylistCollection(userId, playlist));
            }
        } else {
            note.setSourceType(NoteSourceType.STANDALONE);
            note.setPosition(null);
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
                if (note.getSourcePlaylist() != null) {
                    note.setPosition(nextPosition(userId, note.getSourcePlaylist().getId()));
                    note.setCollection(noteCollectionService.ensurePlaylistCollection(userId, note.getSourcePlaylist()));
                }
            } else {
                verifyVersion(existing, request.version());
                note = existing;
                // keep source snapshots fresh when the note is actively edited from the video page
                if (note.getVideo() != null) {
                    UUID previousPlaylistId = note.getSourcePlaylist() != null ? note.getSourcePlaylist().getId() : null;
                    applyVideoSource(note, note.getVideo());
                    UUID currentPlaylistId = note.getSourcePlaylist() != null ? note.getSourcePlaylist().getId() : null;
                    if (currentPlaylistId != null && (note.getPosition() == null || !currentPlaylistId.equals(previousPlaylistId))) {
                        note.setPosition(nextPosition(userId, currentPlaylistId));
                    }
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
        UUID playlistId = note.getSourcePlaylist() != null ? note.getSourcePlaylist().getId()
                : (note.getVideo() != null && note.getVideo().getPlaylist() != null ? note.getVideo().getPlaylist().getId() : null);
        noteRepository.delete(note);
        noteRepository.flush();
        if (playlistId != null) {
            normalizePositions(userId, playlistId);
        }
    }

    @Transactional
    public NoteDto detachSource(UUID userId, UUID noteId) {
        NoteEntity note = requireOwnedNote(userId, noteId);
        UUID playlistId = note.getSourcePlaylist() != null ? note.getSourcePlaylist().getId()
                : (note.getVideo() != null && note.getVideo().getPlaylist() != null ? note.getVideo().getPlaylist().getId() : null);
        detach(note);
        NoteDto dto = toDto(noteRepository.saveAndFlush(note));
        if (playlistId != null) {
            normalizePositions(userId, playlistId);
        }
        return dto;
    }

    @Transactional
    public void reorderPlaylistNotes(UUID userId, UUID playlistId, ReorderNotesRequest request) {
        accessService.requireOwnedPlaylist(userId, playlistId);
        List<NoteEntity> notes = noteRepository.findByUserIdAndPlaylistId(userId, playlistId);
        if (notes.size() != request.items().size()) {
            throw new BadRequestException("Reorder request must include every playlist note exactly once.");
        }
        java.util.Map<UUID, NoteEntity> byId = new java.util.HashMap<>();
        for (NoteEntity note : notes) {
            byId.put(note.getId(), note);
        }
        java.util.Set<Integer> seenPositions = new java.util.HashSet<>();
        for (ReorderNoteRequest item : request.items()) {
            if (item.noteId() == null) {
                throw new BadRequestException("noteId is required.");
            }
            if (item.position() < 0 || item.position() >= notes.size() || !seenPositions.add(item.position())) {
                throw new BadRequestException("Positions must be contiguous and unique.");
            }
            NoteEntity note = byId.remove(item.noteId());
            if (note == null) {
                throw new BadRequestException("Reorder request contains a note that does not belong to this playlist.");
            }
            note.setPosition(item.position());
        }
        if (!byId.isEmpty()) {
            throw new BadRequestException("Reorder request must include every playlist note exactly once.");
        }
        noteRepository.saveAll(notes);
        noteRepository.flush();
    }

    /**
     * Compatibility hook: when a video disappears, keep the note. If the owning playlist is still
     * present for the user, convert to a playlist note; otherwise detach to standalone.
     */
    @Transactional
    public void detachNotesForVideo(UUID userId, UUID videoId) {
        List<NoteEntity> notes = noteRepository.findAllByUserIdAndVideoId(userId, videoId);
        for (NoteEntity note : notes) {
            UUID playlistId = note.getSourcePlaylist() != null ? note.getSourcePlaylist().getId()
                    : (note.getVideo() != null && note.getVideo().getPlaylist() != null ? note.getVideo().getPlaylist().getId() : null);
            String playlistTitle = note.getSourcePlaylistTitle();
            if (playlistTitle == null && note.getSourcePlaylist() != null) playlistTitle = note.getSourcePlaylist().getTitle();
            if (playlistTitle == null && note.getVideo() != null && note.getVideo().getPlaylist() != null) {
                playlistTitle = note.getVideo().getPlaylist().getTitle();
            }
            if (note.getSourceVideoTitle() == null && note.getVideo() != null) {
                note.setSourceVideoTitle(note.getVideo().getTitle());
            }
            note.setVideo(null);
            if (playlistId != null && userPlaylistRepository.existsByUserIdAndPlaylistId(userId, playlistId)) {
                PlaylistEntity playlist = accessService.requireOwnedPlaylist(userId, playlistId).getPlaylist();
                note.setSourceType(NoteSourceType.PLAYLIST);
                note.setSourcePlaylist(playlist);
                note.setSourcePlaylistTitle(playlistTitle != null ? playlistTitle : playlist.getTitle());
                if (note.getPosition() == null) {
                    note.setPosition(nextPosition(userId, playlistId));
                }
            } else {
                note.setSourcePlaylist(null);
                note.setSourceType(NoteSourceType.STANDALONE);
                note.setSourcePlaylistTitle(playlistTitle);
                // position preserved as historical metadata
            }
        }
        if (!notes.isEmpty()) {
            noteRepository.saveAll(notes);
        }
    }
    @Transactional
    public int detachNotesForPlaylist(UUID userId, UUID playlistId) {
        List<NoteEntity> notes = noteRepository.findByUserIdAndPlaylistId(userId, playlistId);
        for (NoteEntity note : notes) {
            // Keep the note content/history, but sever the live playlist/video associations owned by this playlist.
            // Preserve relative ordering (position) as historical metadata while clearing playlist_id.
            if (note.getVideo() != null && note.getVideo().getPlaylist() != null
                    && playlistId.equals(note.getVideo().getPlaylist().getId())) {
                detach(note, true);
            } else if (note.getSourcePlaylist() != null && playlistId.equals(note.getSourcePlaylist().getId())) {
                detach(note, true);
            }
        }
        if (!notes.isEmpty()) {
            noteRepository.saveAll(notes);
        }
        return notes.size();
    }

    private void detach(NoteEntity note) {
        detach(note, false);
    }

    /**
     * @param preservePosition keep the numeric position when the note is being detached because its
     *                         playlist was removed; the playlist association is still cleared but the
     *                         relative ordering is preserved as historical metadata.
     */
    private void detach(NoteEntity note, boolean preservePosition) {
        if (note.getSourceType() == NoteSourceType.VIDEO) {
            // Keep snapshots as historical metadata.
            if (note.getSourceVideoTitle() == null && note.getVideo() != null) {
                note.setSourceVideoTitle(note.getVideo().getTitle());
            }
            if (note.getSourcePlaylistTitle() == null && note.getVideo() != null && note.getVideo().getPlaylist() != null) {
                note.setSourcePlaylistTitle(note.getVideo().getPlaylist().getTitle());
            }
        }
        if (note.getSourcePlaylistTitle() == null && note.getSourcePlaylist() != null) {
            note.setSourcePlaylistTitle(note.getSourcePlaylist().getTitle());
        }
        note.setVideo(null);
        note.setSourcePlaylist(null);
        note.setSourceType(NoteSourceType.STANDALONE);
        if (!preservePosition) {
            note.setPosition(null);
        }
    }

    private int nextPosition(UUID userId, UUID playlistId) {
        int max = noteRepository.findMaxPosition(userId, playlistId);
        return Math.max(0, max + 1);
    }

    private void normalizePositions(UUID userId, UUID playlistId) {
        List<NoteEntity> notes = noteRepository.findByUserIdAndPlaylistId(userId, playlistId).stream()
                .sorted(java.util.Comparator
                        .comparing((NoteEntity n) -> n.getPosition() == null ? Integer.MAX_VALUE : n.getPosition())
                        .thenComparing(NoteEntity::getCreatedAt, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder()))
                        .thenComparing(NoteEntity::getId))
                .toList();
        int pos = 0;
        for (NoteEntity note : notes) {
            note.setPosition(pos++);
        }
        if (!notes.isEmpty()) {
            noteRepository.saveAll(notes);
        }
    }

    private void applyVideoSource(NoteEntity note, VideoEntity video) {
        PlaylistEntity playlist = video.getPlaylist();
        note.setSourceType(NoteSourceType.VIDEO);
        note.setVideo(video);
        note.setSourcePlaylist(playlist);
        note.setSourceVideoTitle(video.getTitle());
        note.setSourcePlaylistTitle(playlist != null ? playlist.getTitle() : null);
    }

    private void applyPlaylistSource(NoteEntity note, PlaylistEntity playlist) {
        note.setSourceType(NoteSourceType.PLAYLIST);
        note.setVideo(null);
        note.setSourcePlaylist(playlist);
        note.setSourceVideoTitle(null);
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
        if (note.getSourceType() == NoteSourceType.PLAYLIST && note.getSourcePlaylistTitle() != null) {
            return normalizeTitle(note.getSourcePlaylistTitle());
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
                note.getPosition(),
                note.getCollection() == null ? null : note.getCollection().getId(),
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
                note.getPosition(),
                note.getCollection() == null ? null : note.getCollection().getId(),
                note.getCreatedAt(),
                note.getUpdatedAt(),
                toSource(note)
        );
    }

    private NoteSourceDto toSource(NoteEntity note) {
        UUID videoId = note.getVideo() != null ? note.getVideo().getId() : null;
        UUID playlistId = null;
        String playlistTitle = note.getSourcePlaylistTitle();
        String videoTitle = note.getSourceVideoTitle();
        if (note.getVideo() != null) {
            if (note.getVideo().getPlaylist() != null) {
                playlistId = note.getVideo().getPlaylist().getId();
                if (playlistTitle == null) {
                    playlistTitle = note.getVideo().getPlaylist().getTitle();
                }
            }
            if (videoTitle == null) {
                videoTitle = note.getVideo().getTitle();
            }
        } else if (note.getSourcePlaylist() != null) {
            playlistId = note.getSourcePlaylist().getId();
            if (playlistTitle == null) {
                playlistTitle = note.getSourcePlaylist().getTitle();
            }
        }
        NoteSourceType effectiveType = note.getSourceType();
        if (effectiveType == NoteSourceType.VIDEO && videoId == null && playlistId != null) {
            // A video row can disappear without the note being rewritten; expose it as a playlist note.
            effectiveType = NoteSourceType.PLAYLIST;
        }
        boolean detached = effectiveType == NoteSourceType.STANDALONE
                && (videoTitle != null || playlistTitle != null);
        return new NoteSourceDto(
                effectiveType,
                playlistId,
                videoId,
                playlistTitle,
                videoTitle,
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








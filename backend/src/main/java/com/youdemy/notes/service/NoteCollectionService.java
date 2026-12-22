package com.youdemy.notes.service;

import com.youdemy.common.exception.BadRequestException;
import com.youdemy.common.exception.ConflictException;
import com.youdemy.common.exception.ResourceNotFoundException;
import com.youdemy.notes.dto.CreateNoteCollectionRequest;
import com.youdemy.notes.dto.MoveNoteCollectionRequest;
import com.youdemy.notes.dto.NoteCollectionDto;
import com.youdemy.notes.dto.RenameNoteCollectionRequest;
import com.youdemy.notes.entity.NoteCollectionEntity;
import com.youdemy.notes.repository.NoteCollectionRepository;
import com.youdemy.notes.repository.NoteRepository;
import com.youdemy.playlist.entity.PlaylistEntity;
import com.youdemy.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Manages the user-owned note collection tree. Collections never own note content. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoteCollectionService {

    private final NoteCollectionRepository collectionRepository;
    private final NoteRepository noteRepository;
    private final UserRepository userRepository;

    public List<NoteCollectionDto> listCollections(UUID userId) {
        return new ArrayList<>(buildDtos(userId).values());
    }

    @Transactional
    public NoteCollectionDto createCollection(UUID userId, CreateNoteCollectionRequest request) {
        String name = normalizeName(request.name());
        NoteCollectionEntity parent = requireParent(userId, request.parentId());
        UUID parentId = idOrNull(parent);
        ensureNameAvailable(userId, parentId, name, null);

        NoteCollectionEntity collection = new NoteCollectionEntity();
        collection.setUser(userRepository.getReferenceById(userId));
        collection.setParent(parent);
        collection.setName(name);
        NoteCollectionEntity saved = collectionRepository.saveAndFlush(collection);
        return buildDtos(userId).get(saved.getId());
    }

    /**
     * Returns the single auto-associated root collection for a user's playlist, creating it on
     * first use and keeping its name in sync with the playlist unless the user renamed it.
     * Safe to call on every import, resync, or playlist-note creation.
     */
    @Transactional
    public NoteCollectionEntity ensurePlaylistCollection(UUID userId, PlaylistEntity playlist) {
        UUID playlistId = playlist.getId();
        String desired = normalizeAutoName(playlist.getTitle());
        NoteCollectionEntity existing = collectionRepository.findByUserIdAndPlaylistId(userId, playlistId)
                .orElse(null);
        if (existing == null) {
            NoteCollectionEntity collection = new NoteCollectionEntity();
            collection.setUser(userRepository.getReferenceById(userId));
            collection.setParent(null);
            collection.setPlaylist(playlist);
            collection.setName(uniqueSiblingName(userId, null, desired, null));
            collection.setNameCustomized(false);
            return collectionRepository.saveAndFlush(collection);
        }
        if (!existing.isNameCustomized()) {
            String target = uniqueSiblingName(userId, idOrNull(existing.getParent()), desired, existing.getId());
            if (!target.equals(existing.getName())) {
                existing.setName(target);
                collectionRepository.saveAndFlush(existing);
            }
        }
        return existing;
    }

    @Transactional
    public NoteCollectionDto renameCollection(UUID userId, UUID collectionId, RenameNoteCollectionRequest request) {
        NoteCollectionEntity collection = requireOwned(userId, collectionId);
        String name = normalizeName(request.name());
        ensureNameAvailable(userId, idOrNull(collection.getParent()), name, collectionId);
        if (!name.equals(collection.getName())) {
            collection.setName(name);
            collection.setNameCustomized(true);
            collectionRepository.saveAndFlush(collection);
        }
        return buildDtos(userId).get(collectionId);
    }

    @Transactional
    public NoteCollectionDto moveCollection(UUID userId, UUID collectionId, MoveNoteCollectionRequest request) {
        NoteCollectionEntity collection = requireOwned(userId, collectionId);
        UUID requestedParentId = request.parentId();
        if (requestedParentId != null && requestedParentId.equals(collectionId)) {
            throw new BadRequestException("A collection cannot be moved inside itself.");
        }
        if (requestedParentId != null && descendantIds(userId, collectionId).contains(requestedParentId)) {
            throw new BadRequestException("A collection cannot be moved inside one of its descendants.");
        }

        NoteCollectionEntity parent = requireParent(userId, requestedParentId);
        ensureNameAvailable(userId, requestedParentId, collection.getName(), collectionId);
        collection.setParent(parent);
        collectionRepository.saveAndFlush(collection);
        return buildDtos(userId).get(collectionId);
    }

    /**
     * Deletes only the selected collection. Its direct children are promoted to its
     * parent level and notes directly in it become unorganized. No note is deleted,
     * and notes in child collections remain where they are.
     */
    @Transactional
    public void deleteCollection(UUID userId, UUID collectionId) {
        NoteCollectionEntity collection = requireOwned(userId, collectionId);
        NoteCollectionEntity grandparent = collection.getParent();

        List<NoteCollectionEntity> children = collectionRepository.findChildren(userId, collectionId);
        UUID grandparentId = idOrNull(grandparent);
        for (NoteCollectionEntity child : children) {
            ensureNameAvailable(userId, grandparentId, child.getName(), child.getId());
        }
        for (NoteCollectionEntity child : children) {
            child.setParent(grandparent);
        }
        collectionRepository.saveAll(children);
        collectionRepository.flush();

        noteRepository.unassignNotesFromCollection(userId, collectionId);
        collectionRepository.deleteById(collectionId);
        collectionRepository.flush();
    }

    public NoteCollectionEntity requireOwned(UUID userId, UUID collectionId) {
        return collectionRepository.findByIdAndUserId(collectionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Collection not found."));
    }

    private NoteCollectionEntity requireParent(UUID userId, UUID parentId) {
        return parentId == null ? null : requireOwned(userId, parentId);
    }

    private String normalizeName(String name) {
        if (name == null) {
            throw new BadRequestException("Collection name is required.");
        }
        String normalized = name.trim();
        if (normalized.isEmpty()) {
            throw new BadRequestException("Collection name is required.");
        }
        if (normalized.length() > 255) {
            throw new BadRequestException("Collection name is too long.");
        }
        return normalized;
    }

    private void ensureNameAvailable(UUID userId, UUID parentId, String name, UUID excludeId) {
        if (collectionRepository.existsSiblingName(userId, parentId, name, excludeId)) {
            throw new ConflictException("A collection with this name already exists here.");
        }
    }

    private String normalizeAutoName(String title) {
        String normalized = title == null ? "" : title.trim();
        if (normalized.isEmpty()) {
            return "Untitled playlist";
        }
        return normalized.length() > 255 ? normalized.substring(0, 255).trim() : normalized;
    }

    /** Picks a collision-free sibling name, matching the V6/V7 case-insensitive uniqueness rules. */
    private String uniqueSiblingName(UUID userId, UUID parentId, String desired, UUID excludeId) {
        if (!collectionRepository.existsSiblingName(userId, parentId, desired, excludeId)) {
            return desired;
        }
        for (int attempt = 2; attempt <= 1000; attempt++) {
            String suffix = " (" + attempt + ")";
            String base = desired.substring(0, Math.min(desired.length(), 255 - suffix.length()));
            String candidate = base.trim() + suffix;
            if (!collectionRepository.existsSiblingName(userId, parentId, candidate, excludeId)) {
                return candidate;
            }
        }
        throw new ConflictException("Could not generate a unique collection name.");
    }

    private Set<UUID> descendantIds(UUID userId, UUID rootId) {
        List<NoteCollectionEntity> all = collectionRepository.findAllForUser(userId);
        Set<UUID> descendants = new HashSet<>();
        Deque<UUID> queue = new ArrayDeque<>();
        queue.add(rootId);
        while (!queue.isEmpty()) {
            UUID current = queue.removeFirst();
            for (NoteCollectionEntity candidate : all) {
                UUID parentId = idOrNull(candidate.getParent());
                if (current.equals(parentId) && descendants.add(candidate.getId())) {
                    queue.addLast(candidate.getId());
                }
            }
        }
        return descendants;
    }

    private Map<UUID, NoteCollectionDto> buildDtos(UUID userId) {
        List<NoteCollectionEntity> all = collectionRepository.findAllForUser(userId);
        Map<UUID, Long> directCounts = new HashMap<>();
        for (Object[] row : noteRepository.countNotesByCollection(userId)) {
            if (row[0] != null) {
                directCounts.put((UUID) row[0], ((Number) row[1]).longValue());
            }
        }

        Map<UUID, List<NoteCollectionEntity>> children = new LinkedHashMap<>();
        for (NoteCollectionEntity collection : all) {
            children.computeIfAbsent(idOrNull(collection.getParent()), key -> new ArrayList<>()).add(collection);
        }

        Map<UUID, Long> totalCounts = new HashMap<>();
        Set<UUID> visiting = new HashSet<>();
        for (NoteCollectionEntity collection : all) {
            computeTotal(collection, children, directCounts, totalCounts, visiting);
        }

        Map<UUID, NoteCollectionDto> result = new LinkedHashMap<>();
        for (NoteCollectionEntity collection : all) {
            UUID id = collection.getId();
            long direct = directCounts.getOrDefault(id, 0L);
            long total = totalCounts.getOrDefault(id, direct);
            result.put(id, new NoteCollectionDto(
                    id,
                    idOrNull(collection.getParent()),
                    collection.getName(),
                    direct,
                    total,
                    collection.getCreatedAt(),
                    collection.getUpdatedAt()
            ));
        }
        return result;
    }

    private long computeTotal(NoteCollectionEntity collection,
                              Map<UUID, List<NoteCollectionEntity>> children,
                              Map<UUID, Long> directCounts,
                              Map<UUID, Long> totalCounts,
                              Set<UUID> visiting) {
        UUID id = collection.getId();
        Long cached = totalCounts.get(id);
        if (cached != null) return cached;

        long total = directCounts.getOrDefault(id, 0L);
        if (!visiting.add(id)) return total;

        for (NoteCollectionEntity child : children.getOrDefault(id, List.of())) {
            total += computeTotal(child, children, directCounts, totalCounts, visiting);
        }
        visiting.remove(id);
        totalCounts.put(id, total);
        return total;
    }

    private UUID idOrNull(NoteCollectionEntity collection) {
        return collection == null ? null : collection.getId();
    }
}

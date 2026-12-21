package com.youdemy.notes.controller;

import com.youdemy.common.ApiResponse;
import com.youdemy.common.PagedResponse;
import com.youdemy.notes.dto.CreateNoteRequest;
import com.youdemy.notes.dto.MoveNoteRequest;
import com.youdemy.notes.dto.NoteDto;
import com.youdemy.notes.dto.NoteGroupDto;
import com.youdemy.notes.dto.NoteSummaryDto;
import com.youdemy.notes.dto.UpdateNoteRequest;
import com.youdemy.notes.service.NoteService;
import com.youdemy.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/notes")
@RequiredArgsConstructor
public class NoteController {

    private final NoteService noteService;
    private final UserService userService;

    @PostMapping
    public ResponseEntity<ApiResponse<NoteDto>> create(@Valid @RequestBody CreateNoteRequest request) {
        NoteDto created = noteService.createNote(userService.currentUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created, "Note created."));
    }

    @GetMapping
    public ApiResponse<PagedResponse<NoteSummaryDto>> list(
            @RequestParam(defaultValue = "all") String filter,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "updated_desc") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ApiResponse.ok(toPagedResponse(
                noteService.listNotes(userService.currentUserId(), filter, q, sort, page, size)));
    }

    @GetMapping("/groups")
    public ApiResponse<List<NoteGroupDto>> groups(
            @RequestParam(defaultValue = "all") String filter,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "updated_desc") String sort) {
        return ApiResponse.ok(noteService.listNoteGroups(userService.currentUserId(), filter, q, sort));
    }

    @GetMapping("/search")
    public ApiResponse<PagedResponse<NoteSummaryDto>> search(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "all") String filter,
            @RequestParam(defaultValue = "updated_desc") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ApiResponse.ok(toPagedResponse(
                noteService.listNotes(userService.currentUserId(), filter, q, sort, page, size)));
    }

    @GetMapping("/{noteId}")
    public ApiResponse<NoteDto> get(@PathVariable UUID noteId) {
        return ApiResponse.ok(noteService.getNote(userService.currentUserId(), noteId));
    }

    @PutMapping("/{noteId}")
    public ApiResponse<NoteDto> update(@PathVariable UUID noteId, @Valid @RequestBody UpdateNoteRequest request) {
        return ApiResponse.ok(noteService.updateNote(userService.currentUserId(), noteId, request), "Note saved.");
    }

    @DeleteMapping("/{noteId}")
    public ApiResponse<Void> delete(@PathVariable UUID noteId) {
        noteService.deleteNote(userService.currentUserId(), noteId);
        return ApiResponse.ok(null, "Note deleted.");
    }

    @PatchMapping("/{noteId}/collection")
    public ApiResponse<NoteDto> moveToCollection(@PathVariable UUID noteId,
                                                  @Valid @RequestBody MoveNoteRequest request) {
        return ApiResponse.ok(
                noteService.moveNoteToCollection(userService.currentUserId(), noteId, request.collectionId()),
                request.collectionId() == null ? "Note removed from its collection." : "Note moved.");
    }

    @PatchMapping("/{noteId}/source")
    public ApiResponse<NoteDto> detach(@PathVariable UUID noteId) {
        return ApiResponse.ok(noteService.detachSource(userService.currentUserId(), noteId), "Note detached from source.");
    }

    private PagedResponse<NoteSummaryDto> toPagedResponse(Page<NoteSummaryDto> page) {
        return PagedResponse.of(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements());
    }
}

package com.treadbay.backend.controller;

import com.treadbay.backend.dto.BoardDto;
import com.treadbay.backend.dto.BoardDto.ColumnDto;
import com.treadbay.backend.dto.ColumnMoveRequest;
import com.treadbay.backend.dto.MoveRequest;
import com.treadbay.backend.service.BoardService;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/shops/{shopId}/board")
public class BoardController {

    private final BoardService boardService;

    public BoardController(BoardService boardService) {
        this.boardService = boardService;
    }

    @GetMapping
    public BoardDto load(@PathVariable Long shopId, Principal principal) {
        return boardService.load(shopId, principal);
    }

    @PostMapping("/tickets/{ticketId}/move")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void moveTicket(@PathVariable Long shopId, @PathVariable Long ticketId,
            @Valid @RequestBody MoveRequest request, Principal principal) {
        boardService.moveTicket(shopId, ticketId, request, principal);
    }

    @PostMapping("/columns")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addColumn(@PathVariable Long shopId, @Valid @RequestBody ColumnDto request, Principal principal) {
        boardService.addColumn(shopId, request, principal);
    }

    @PostMapping("/columns/{columnId}/move")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void moveColumn(@PathVariable Long shopId, @PathVariable String columnId,
            @RequestBody ColumnMoveRequest request, Principal principal) {
        boardService.moveColumn(shopId, columnId, request.beforeId(), principal);
    }

    @PostMapping("/columns/{columnId}/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteColumn(@PathVariable Long shopId, @PathVariable String columnId, Principal principal) {
        boardService.deleteColumn(shopId, columnId, principal);
    }
}

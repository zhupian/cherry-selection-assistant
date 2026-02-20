package com.pian.selectionassistant.action.controller;

import com.pian.selectionassistant.action.dto.SelectionActionRequest;
import com.pian.selectionassistant.action.dto.SelectionActionResponse;
import com.pian.selectionassistant.action.service.SelectionActionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class SelectionActionController {

    private static final Logger log = LoggerFactory.getLogger(SelectionActionController.class);

    private final SelectionActionService selectionActionService;

    public SelectionActionController(SelectionActionService selectionActionService) {
        this.selectionActionService = selectionActionService;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }

    @PostMapping("/actions/execute")
    public SelectionActionResponse execute(@Valid @RequestBody SelectionActionRequest request) {
        return selectionActionService.execute(request);
    }

    @PostMapping(path = "/actions/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> stream(@Valid @RequestBody SelectionActionRequest request) {
        log.info("收到流式划词请求: actionType={}, textLength={}", request.actionType(), request.selectedText().length());
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_EVENT_STREAM)
                .body(selectionActionService.stream(request));
    }
}




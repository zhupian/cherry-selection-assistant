package com.pian.selectionassistant.action.service;

import com.pian.selectionassistant.action.dto.SelectionActionRequest;
import com.pian.selectionassistant.action.dto.SelectionActionResponse;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

public interface SelectionActionService {

    SelectionActionResponse execute(SelectionActionRequest request);

    SseEmitter stream(SelectionActionRequest request);
}

package com.pian.selectionassistant.action.service;

import com.pian.selectionassistant.action.dto.ActionStreamEvent;
import com.pian.selectionassistant.action.dto.SelectionActionRequest;
import com.pian.selectionassistant.action.dto.SelectionActionResponse;
import com.pian.selectionassistant.action.prompt.ActionPromptFactory;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.StreamingChatModel;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.chat.response.StreamingChatResponseHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.function.Supplier;

@Service
public class LangChain4jSelectionActionService implements SelectionActionService {

    private static final Logger log = LoggerFactory.getLogger(LangChain4jSelectionActionService.class);

    private final ActionPromptFactory actionPromptFactory;
    private final ChatModel chatModel;
    private final StreamingChatModel streamingChatModel;
    private final Supplier<SseEmitter> emitterSupplier;

    @Autowired
    public LangChain4jSelectionActionService(
            ActionPromptFactory actionPromptFactory,
            ChatModel chatModel,
            StreamingChatModel streamingChatModel
    ) {
        this(actionPromptFactory, chatModel, streamingChatModel, () -> new SseEmitter(60_000L));
    }

    LangChain4jSelectionActionService(
            ActionPromptFactory actionPromptFactory,
            ChatModel chatModel,
            StreamingChatModel streamingChatModel,
            Supplier<SseEmitter> emitterSupplier
    ) {
        this.actionPromptFactory = actionPromptFactory;
        this.chatModel = chatModel;
        this.streamingChatModel = streamingChatModel;
        this.emitterSupplier = emitterSupplier;
    }

    @Override
    public SelectionActionResponse execute(SelectionActionRequest request) {
        String prompt = actionPromptFactory.buildPrompt(request);
        log.info("执行划词动作: actionType={}", request.actionType());
        String content = chatModel.chat(prompt);
        return new SelectionActionResponse(request.actionType(), content);
    }

    @Override
    public SseEmitter stream(SelectionActionRequest request) {
        String prompt = actionPromptFactory.buildPrompt(request);
        SseEmitter emitter = emitterSupplier.get();

        log.info("流式执行划词动作: actionType={}", request.actionType());
        if (!sendEvent(emitter, "start", "")) {
            return emitter;
        }

        try {
            streamingChatModel.chat(prompt, new StreamingChatResponseHandler() {
                @Override
                public void onPartialResponse(String partialResponse) {
                    sendEvent(emitter, "delta", partialResponse);
                }

                @Override
                public void onCompleteResponse(ChatResponse completeResponse) {
                    completeStreamAfterTerminalEvent(emitter, "complete", "");
                }

                @Override
                public void onError(Throwable error) {
                    log.error("流式执行失败", error);
                    completeStreamAfterTerminalEvent(emitter, "error", buildErrorMessage(error));
                }
            });
        } catch (RuntimeException exception) {
            log.error("调用 DeepSeek 失败", exception);
            completeStreamAfterTerminalEvent(emitter, "error", buildErrorMessage(exception));
        }

        return emitter;
    }

    private void completeStreamAfterTerminalEvent(SseEmitter emitter, String eventName, String content) {
        if (sendEvent(emitter, eventName, content)) {
            emitter.complete();
        }
    }

    private boolean sendEvent(SseEmitter emitter, String eventName, String content) {
        try {
            emitter.send(SseEmitter.event()
                    .name(eventName)
                    .data(new ActionStreamEvent(eventName, content), MediaType.APPLICATION_JSON));
            return true;
        } catch (IOException | IllegalStateException exception) {
            log.error("发送 SSE 事件失败: event={}", eventName, exception);
            return false;
        }
    }

    private String buildErrorMessage(Throwable error) {
        return error.getMessage() != null ? error.getMessage() : error.getClass().getSimpleName();
    }
}




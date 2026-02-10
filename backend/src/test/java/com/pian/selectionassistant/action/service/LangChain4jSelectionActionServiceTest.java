package com.pian.selectionassistant.action.service;

import com.pian.selectionassistant.action.ActionType;
import com.pian.selectionassistant.action.dto.SelectionActionRequest;
import com.pian.selectionassistant.action.dto.SelectionActionResponse;
import com.pian.selectionassistant.action.prompt.ActionPromptFactory;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.StreamingChatModel;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.chat.response.StreamingChatResponseHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LangChain4jSelectionActionServiceTest {

    @Mock
    private ActionPromptFactory actionPromptFactory;

    @Mock
    private ChatModel chatModel;

    @Mock
    private StreamingChatModel streamingChatModel;

    private LangChain4jSelectionActionService service;

    @BeforeEach
    void setUp() {
        service = new LangChain4jSelectionActionService(actionPromptFactory, chatModel, streamingChatModel);
    }

    @Test
    void shouldPassPromptToChatModel() {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.TRANSLATE,
                "Hello world",
                "zh-CN",
                null,
                null
        );

        when(actionPromptFactory.buildPrompt(request)).thenReturn("prompt-for-chat");
        when(chatModel.chat("prompt-for-chat")).thenReturn("translated-result");

        SelectionActionResponse response = service.execute(request);

        assertThat(response.actionType()).isEqualTo(ActionType.TRANSLATE);
        assertThat(response.content()).isEqualTo("translated-result");
        verify(chatModel).chat("prompt-for-chat");
    }

    @Test
    void shouldPassPromptToStreamingChatModel() {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.EXPLAIN,
                "closure",
                null,
                null,
                null
        );

        when(actionPromptFactory.buildPrompt(request)).thenReturn("prompt-for-stream");
        doAnswer(invocation -> {
            StreamingChatResponseHandler handler = invocation.getArgument(1);
            handler.onPartialResponse("part-1");
            handler.onPartialResponse("part-2");
            handler.onCompleteResponse(mock(ChatResponse.class));
            return null;
        }).when(streamingChatModel).chat(any(String.class), any(StreamingChatResponseHandler.class));

        SseEmitter emitter = service.stream(request);

        assertThat(emitter).isNotNull();

        ArgumentCaptor<String> promptCaptor = ArgumentCaptor.forClass(String.class);
        verify(streamingChatModel).chat(promptCaptor.capture(), any(StreamingChatResponseHandler.class));
        assertThat(promptCaptor.getValue()).isEqualTo("prompt-for-stream");
    }

    @Test
    void shouldCompleteNormallyAfterSendingBusinessErrorEvent() throws Exception {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.TRANSLATE,
                "Hello world",
                "zh-CN",
                null,
                null
        );
        SseEmitter emitter = mock(SseEmitter.class);
        Supplier<SseEmitter> emitterSupplier = () -> emitter;
        service = new LangChain4jSelectionActionService(actionPromptFactory, chatModel, streamingChatModel, emitterSupplier);

        when(actionPromptFactory.buildPrompt(request)).thenReturn("prompt-for-error");
        doAnswer(invocation -> {
            StreamingChatResponseHandler handler = invocation.getArgument(1);
            handler.onError(new IllegalStateException("模型不可用"));
            return null;
        }).when(streamingChatModel).chat(any(String.class), any(StreamingChatResponseHandler.class));

        SseEmitter returnedEmitter = service.stream(request);

        assertThat(returnedEmitter).isSameAs(emitter);
        verify(emitter, times(2)).send(any(SseEmitter.SseEventBuilder.class));
        verify(emitter).complete();
        verify(emitter, never()).completeWithError(any());
    }

    @Test
    void shouldNotForceCompleteWhenWritingBusinessErrorEventFails() throws Exception {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.TRANSLATE,
                "Hello world",
                "zh-CN",
                null,
                null
        );
        SseEmitter emitter = mock(SseEmitter.class);
        Supplier<SseEmitter> emitterSupplier = () -> emitter;
        service = new LangChain4jSelectionActionService(actionPromptFactory, chatModel, streamingChatModel, emitterSupplier);

        when(actionPromptFactory.buildPrompt(request)).thenReturn("prompt-for-error");
        doNothing()
                .doThrow(new IOException("broken pipe"))
                .when(emitter)
                .send(any(SseEmitter.SseEventBuilder.class));
        doAnswer(invocation -> {
            StreamingChatResponseHandler handler = invocation.getArgument(1);
            handler.onError(new IllegalStateException("模型不可用"));
            return null;
        }).when(streamingChatModel).chat(any(String.class), any(StreamingChatResponseHandler.class));

        service.stream(request);

        verify(emitter, times(2)).send(any(SseEmitter.SseEventBuilder.class));
        verify(emitter, never()).complete();
        verify(emitter, never()).completeWithError(any());
    }
}

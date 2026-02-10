package com.pian.selectionassistant.action.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pian.selectionassistant.action.ActionType;
import com.pian.selectionassistant.action.dto.SelectionActionRequest;
import com.pian.selectionassistant.action.service.SelectionActionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SelectionActionController.class)
class SelectionActionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private SelectionActionService selectionActionService;

    @Test
    void shouldReturnHealthStatus() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void shouldReturnBadRequestWhenSelectedTextMissing() throws Exception {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.TRANSLATE,
                "",
                "zh-CN",
                null,
                null
        );

        mockMvc.perform(post("/api/v1/actions/execute")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void shouldAcceptLowercaseActionTypeFromDesktopClient() throws Exception {
        when(selectionActionService.execute(any())).thenReturn(new com.pian.selectionassistant.action.dto.SelectionActionResponse(
                ActionType.TRANSLATE,
                "translated"
        ));

        mockMvc.perform(post("/api/v1/actions/execute")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "actionType": "translate",
                                  "selectedText": "Hello world",
                                  "targetLanguage": "zh-CN"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value("translated"));
    }

    @Test
    void shouldExposeStreamEndpointAsSse() throws Exception {
        SseEmitter emitter = new SseEmitter();
        emitter.complete();
        when(selectionActionService.stream(any())).thenReturn(emitter);

        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.EXPLAIN,
                "closure",
                null,
                null,
                null
        );

        MvcResult result = mockMvc.perform(post("/api/v1/actions/stream")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(request().asyncStarted())
                .andReturn();

        mockMvc.perform(asyncDispatch(result))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_EVENT_STREAM));
    }
}

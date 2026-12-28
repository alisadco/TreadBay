package com.treadbay.backend.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.treadbay.backend.model.Vehicle;
import com.treadbay.backend.repository.VehicleRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

class FitmentServiceTest {

    private final VehicleRepository vehicles = mock();
    private final WheelSizeClient wheelSize = mock();
    private final FitmentService service = new FitmentService(vehicles, wheelSize, mock(ShopAccess.class));

    @BeforeEach
    void setUp() {
        when(wheelSize.configured()).thenReturn(true);
        when(wheelSize.models(any(), anyInt())).thenReturn(
            List.of(new WheelSizeClient.Model("cr-v", "CR-V"), new WheelSizeClient.Model("civic-5d", "Civic 5d")));
        car("Honda", "crv");
    }

    private void car(String make, String model) {
        Vehicle car = new Vehicle();
        car.setModelYear(2019);
        car.setMake(make);
        car.setModel(model);
        when(vehicles.findByIdAndShopId(3L, 1L)).thenReturn(Optional.of(car));
    }

    private String refusal() {
        var e = assertThrows(ResponseStatusException.class, () -> service.find(1L, 3L, null, null));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatusCode());
        return e.getReason();
    }

    @Test
    void findsTheModelHoweverItIsWritten() {
        assertEquals("cr-v", service.find(1L, 3L, "", null).model());
        verify(wheelSize).versions("honda", "cr-v", 2019);
    }

    @Test
    void asksWhenTheModelIsNotClear() {
        car("Honda", "Civic");
        var found = service.find(1L, 3L, null, null);
        assertNull(found.model());
        assertEquals(2, found.models().size());
        verify(wheelSize, never()).versions(any(), any(), anyInt());
        assertEquals("civic-5d", service.find(1L, 3L, "civic-5d", null).model());
    }

    @Test
    void knowsOtherNamesForMakes() {
        car("Mercedes-Benz", "C300");
        service.find(1L, 3L, null, null);
        verify(wheelSize).models("mercedes", 2019);
        car("Land Rover", "Defender");
        service.find(1L, 3L, null, null);
        verify(wheelSize).models("land-rover", 2019);
    }

    @Test
    void explainsProblemsWithoutTheKey() {
        assertTrue(refusalFor(new HttpClientErrorException(HttpStatus.FORBIDDEN)).contains("API key"));
        assertTrue(refusalFor(new HttpClientErrorException(HttpStatus.TOO_MANY_REQUESTS)).contains("limit"));
        assertEquals("Wheel-Size is not responding. Try again.",
            refusalFor(new ResourceAccessException("https://wheels.test/?user_key=secret")));
        when(wheelSize.configured()).thenReturn(false);
        assertTrue(refusal().contains("not set up"));
    }

    private String refusalFor(RestClientException problem) {
        doThrow(problem).when(wheelSize).models(any(), anyInt());
        return refusal();
    }
}

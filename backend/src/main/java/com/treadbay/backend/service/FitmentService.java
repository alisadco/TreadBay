package com.treadbay.backend.service;

import com.treadbay.backend.dto.FitmentResponse;
import com.treadbay.backend.model.Vehicle;
import com.treadbay.backend.repository.VehicleRepository;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;

// not transactional: a database transaction shouldn't stay open while waiting for Wheel-Size
@Service
public class FitmentService {

    // names people and VIN decoders use, and what Wheel-Size calls them
    private static final Map<String, String> MAKES =
        Map.of("mercedes-benz", "mercedes", "chevy", "chevrolet", "vw", "volkswagen");

    private final VehicleRepository vehicles;
    private final WheelSizeClient wheelSize;
    private final ShopAccess access;

    public FitmentService(VehicleRepository vehicles, WheelSizeClient wheelSize, ShopAccess access) {
        this.vehicles = vehicles;
        this.wheelSize = wheelSize;
        this.access = access;
    }

    /** Uses the picked model, or finds the one with the car's own model name when none was picked. */
    public FitmentResponse find(Long shopId, Long carId, String picked, Principal principal) {
        access.requireMember(shopId, principal);
        Vehicle car = vehicles.findByIdAndShopId(carId, shopId).orElseThrow(Errors::notFound);
        if (!wheelSize.configured()) throw Errors.unavailable("Tire size lookup is not set up on the server.");
        String make = makeSlug(car.getMake());
        try {
            List<WheelSizeClient.Model> models = wheelSize.models(make, car.getModelYear());
            String wanted = plain(picked == null || picked.isBlank() ? car.getModel() : picked);
            String model = models.stream()
                .filter(m -> plain(m.slug()).equals(wanted) || plain(m.name()).equals(wanted))
                .map(WheelSizeClient.Model::slug).findFirst().orElse(null);
            List<WheelSizeClient.Version> versions = model == null ? List.of()
                : wheelSize.versions(make, model, car.getModelYear());
            return new FitmentResponse(models.stream().map(FitmentResponse.ModelOption::from).toList(), model,
                versions.stream().map(FitmentResponse.Version::from).toList());
        } catch (RestClientException e) {
            throw Errors.unavailable(explain(e)); // the original message isn't passed on: its URL can hold the key
        }
    }

    private String explain(RestClientException e) {
        int status = e instanceof HttpClientErrorException refused ? refused.getStatusCode().value() : 0;
        return switch (status) {
            case 401, 403 -> "Wheel-Size did not accept the server’s API key.";
            case 429 -> "The Wheel-Size lookup limit has been reached. Try again later.";
            default -> "Wheel-Size is not responding. Try again.";
        };
    }

    private String makeSlug(String make) {
        String slug = make.trim().toLowerCase().replaceAll("[^a-z0-9]+", "-");
        return MAKES.getOrDefault(slug, slug);
    }

    // "CR-V", "cr v" and "CRV" are the same model
    private String plain(String name) {
        return name.toLowerCase().replaceAll("[^a-z0-9]", "");
    }
}

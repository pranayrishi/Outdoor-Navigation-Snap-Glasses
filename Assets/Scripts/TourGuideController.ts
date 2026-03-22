// @ts-ignore
import { Http } from 'lens';
import { MapComponent } from "../MapComponent/Scripts/MapComponent";
import { SnapPlacesProvider } from "../MapComponent/Scripts/SnapPlacesProvider";
import { InfoCardController } from "./InfoCardController";

@component
export class TourGuideController extends BaseScriptComponent {
    @input
    public mapComponent: MapComponent;

    @input
    public snapPlacesProvider: SnapPlacesProvider;

    @input
    public infoCardPrefab: ObjectPrefab;

    @input
    private updateInterval: number = 30; // Seconds between updates

    @input
    private camera: Camera;  // Assign in Inspector

    private readonly backendUrl = "http://localhost:8001";
    private activeInfoCards: Map<string, InfoCardController> = new Map();
    private lastUpdateTime: number = 0;
    private isUpdating: boolean = false;
    private pinPositions: Map<string, vec3> = new Map();

    public onAwake(): void {
        // Initial update when user location is first set
        this.mapComponent.subscribeOnUserLocationFirstSet(() => {
            this.updateRecommendations();
        });

        // Periodic updates
        this.createEvent("UpdateEvent").bind(() => {
            if (this.shouldUpdateRecommendations()) {
                this.updateRecommendations();
            }
            
            // Update AR card positions
            this.updateCardPositions();
        });
    }

    private async updateRecommendations(): Promise<void> {
        if (this.isUpdating) return;
        this.isUpdating = true;

        try {
            const userLocation = this.mapComponent.getUserLocation();
            if (!userLocation) {
                print("No user location available");
                return;
            }

            // Get nearby places from Snapchat Places API
            const nearbyPlaces = await this.snapPlacesProvider.getNearbyPlacesInfo(
                userLocation,
                50,  // Increased number of places to fetch
                5000, // Reduced radius to 5km for better results
                null  // Remove category filter to get all places
            );

            // Send to our backend for AI ranking
            const request = {
                url: this.backendUrl + "/recommendations",
                method: "POST",
                body: JSON.stringify({
                    latitude: userLocation.latitude,
                    longitude: userLocation.longitude,
                    landmarks: nearbyPlaces.map(place => ({
                        id: place.placeId,
                        name: place.name,
                        latitude: place.centroid.latitude,
                        longitude: place.centroid.longitude,
                        category: place.category,
                        description: place.address ? 
                            `${place.name} - ${place.address.street_address}` : 
                            place.name,
                        distance: this.calculateDistance(
                            userLocation,
                            place.centroid
                        )
                    }))
                }),
                headers: { "Content-Type": "application/json" }
            };

            Http.request(request, (response) => {
                if (response.status === 200) {
                    const recommendations = JSON.parse(response.data);
                    this.updateLandmarks(recommendations.landmarks);
                    this.lastUpdateTime = getTime();
                } else {
                    print("Error fetching recommendations: " + response.status);
                }
            });

        } catch (error) {
            print("Error fetching recommendations: " + error);
        } finally {
            this.isUpdating = false;
        }
    }

    private updateLandmarks(landmarks: any[]): void {
        // Clear existing landmarks
        this.mapComponent.removeMapPins();
        this.activeInfoCards.forEach(card => {
            const obj = card.getTransform().getSceneObject();
            if (obj) obj.destroy();
        });
        this.activeInfoCards.clear();

        // Add new landmarks in recommended order
        landmarks.forEach((landmark, index) => {
            // Create map pin with order number
            const pin = this.mapComponent.createMapPin(
                landmark.longitude,
                landmark.latitude
            );

            // Create AR info card
            const infoCard = this.createInfoCard(landmark, index + 1);
            this.activeInfoCards.set(landmark.id, infoCard);

            const position = new vec3(landmark.longitude, 0, landmark.latitude);
            this.pinPositions.set(landmark.id, position);
        });
    }

    private createInfoCard(landmark: any, orderNumber: number): InfoCardController {
        const cardObject = this.infoCardPrefab.instantiate(this.getSceneObject());
        const controller = (cardObject.getComponent as any)(InfoCardController) as InfoCardController;
        
        controller.setLandmarkInfo({
            title: `${orderNumber}. ${landmark.name}`,
            description: landmark.description,
            rating: landmark.rating,
            category: landmark.category,
            distance: landmark.distance,
            visitDuration: landmark.estimated_time,
            bestTimeToVisit: landmark.best_time_to_visit
        });

        return controller;
    }

    private shouldUpdateRecommendations(): boolean {
        const currentTime = getTime();
        return currentTime - this.lastUpdateTime >= this.updateInterval;
    }

    private updateCardPositions(): void {
        const camera = this.camera;
        if (!camera) return;

        const cameraPosition = camera.getTransform().getWorldPosition();

        this.activeInfoCards.forEach((card, id) => {
            const position = this.pinPositions.get(id);
            if (position) {
                card.positionCard(position, cameraPosition);
            }
        });
    }

    private calculateDistance(pos1: GeoPosition, pos2: GeoPosition): number {
        const R = 6371e3; // Earth's radius in meters
        const φ1 = pos1.latitude * Math.PI / 180;
        const φ2 = pos2.latitude * Math.PI / 180;
        const Δφ = (pos2.latitude - pos1.latitude) * Math.PI / 180;
        const Δλ = (pos2.longitude - pos1.longitude) * Math.PI / 180;

        const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                Math.cos(φ1) * Math.cos(φ2) *
                Math.sin(Δλ/2) * Math.sin(Δλ/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

        return R * c;
    }
}
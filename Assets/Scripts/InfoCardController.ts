@component
export class InfoCardController extends BaseScriptComponent {
    @input
    private titleText: Component;

    @input
    private descriptionText: Component;

    @input
    private ratingText: Component;

    @input
    private durationText: Component;

    @input
    private bestTimeText: Component;

    @input
    private categoryIcon: Image;

    @input
    private cardBackground: Image;

    @input
    private distanceText: Component;

    @input
    private userPinVisual: ObjectPrefab;

    @input
    private mapPinPrefab: ObjectPrefab;

    @input
    mapRenderParent: SceneObject;

    @input
    private museumIcon: Texture;

    @input
    private parkIcon: Texture;

    @input
    private monumentIcon: Texture;

    private componentPrefab: ObjectPrefab = requireAsset("../Prefabs/Map Controller.prefab") as ObjectPrefab;

    public setLandmarkInfo(info: {
        title: string;
        description: string;
        rating?: number;
        category: string;
        distance?: number;  // in meters
        visitDuration?: number;  // in minutes
        bestTimeToVisit?: string;
    }): void {
        // Update text components
        (this.titleText as any).text = info.title;
        (this.descriptionText as any).text = info.description;
        
        if (info.rating) {
            (this.ratingText as any).text = `★ ${info.rating.toFixed(1)}`;
        }

        if (info.distance) {
            const distanceKm = info.distance / 1000;
            (this.distanceText as any).text = distanceKm < 1 
                ? `${(info.distance).toFixed(0)}m away`
                : `${distanceKm.toFixed(1)}km away`;
        }

        if (info.visitDuration) {
            const hours = Math.floor(info.visitDuration / 60);
            const minutes = info.visitDuration % 60;
            (this.durationText as any).text = hours > 0 
                ? `🕒 ${hours}h ${minutes}m`
                : `🕒 ${minutes}m`;
        }

        if (info.bestTimeToVisit) {
            (this.bestTimeText as any).text = `⏰ Best time: ${info.bestTimeToVisit}`;
        }

        // Set category icon
        this.setCategoryIcon(info.category);
    }

    private setCategoryIcon(category: string): void {
        let iconTexture: Texture;
        switch(category) {
            case "museum": iconTexture = this.museumIcon; break;
            case "park": iconTexture = this.parkIcon; break;
            case "monument": iconTexture = this.monumentIcon; break;
            // ... other cases ...
        }
        if (iconTexture) {
            this.categoryIcon.mainPass.baseTex = iconTexture;
        }
    }

    // Position the card in 3D space relative to the landmark
    public positionCard(worldPosition: any, cameraPosition: any): void {
        // Calculate direction from camera to landmark
        const direction = this.normalizeVec3(this.subVec3(worldPosition, cameraPosition));
        
        // Position card slightly above and in front of the landmark
        const cardOffset = this.scaleVec3(direction, 2); // 2 meters in front
        const heightOffset = new vec3(0, 1.5, 0); // 1.5 meters above ground
        
        const finalPosition = this.addVec3(worldPosition, this.addVec3(cardOffset, heightOffset));
        const transform = this.getTransform();
        transform.setWorldPosition(finalPosition);
        
        // Make card face the camera
        transform.setWorldRotation(this.lookAt(transform.getWorldPosition(), cameraPosition));
    }

    private normalizeVec3(v: any): any {
        const length = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
        return new vec3(v.x / length, v.y / length, v.z / length);
    }

    private subVec3(a: any, b: any): any {
        return new vec3(a.x - b.x, a.y - b.y, a.z - b.z);
    }

    private addVec3(a: any, b: any): any {
        return new vec3(a.x + b.x, a.y + b.y, a.z + b.z);
    }

    private scaleVec3(v: any, s: number): any {
        return new vec3(v.x * s, v.y * s, v.z * s);
    }

    private lookAt(from: any, to: any): any {
        const direction = this.normalizeVec3(this.subVec3(to, from));
        const rotationQuat = quat.lookAt(direction, vec3.up());
        return rotationQuat.toEulerAngles();
    }

    onStart() {
        const mapComponentInstance = this.componentPrefab.instantiate(this.getSceneObject());
    }
}
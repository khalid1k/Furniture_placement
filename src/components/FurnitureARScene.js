import React, { useState } from "react";
import {
  ViroARScene,
  Viro3DObject,
  ViroText,
  ViroNode,
  ViroButton,
  ViroFlexView,
  ViroBox,
  ViroMaterials,
  ViroAnimations,
  ViroARPlaneSelector,
  ViroAmbientLight,
  ViroTrackingStateConstants,
} from "@reactvision/react-viro";

// Create materials
ViroMaterials.createMaterials({
  placementIndicator: { diffuseColor: "rgba(0, 255, 0, 0.5)" },
  blue: { diffuseColor: "rgba(0, 0, 255, 1.0)" },
  brown: { diffuseColor: "rgba(139, 69, 19, 1.0)" },
  red: { diffuseColor: "rgba(255, 0, 0, 1.0)" },
  yellow: { diffuseColor: "rgba(255, 255, 0, 1.0)" },
});

// Define animations
ViroAnimations.registerAnimations({
  fadeIn: {
    properties: { opacity: 1 },
    duration: 500,
  },
});

// Furniture configuration
// Verify all paths exist in your project (e.g., assets/models/chair/chair.gltf).
// Recommendation: Convert to GLB for better performance: `gltf-pipeline -i chair.gltf -o chair.glb`.
// Ensure GLTF URIs for .bin and textures match the resources array exactly.
const FURNITURE_CONFIG = {
  chair: {
    source: require("../assets/models/chair/chair.gltf"),
    resources: [
      require("../assets/models/chair/scene.bin"),
      require("../assets/models/chair/textures/Tex_Common_Chair_leg_baseColor.png"),
      require("../assets/models/chair/textures/Tex_Common_Chair_leg_metallicRoughness.png"),
      require("../assets/models/chair/textures/Tex_Common_Chair_leg_normal.png"),
      require("../assets/models/chair/textures/Tex_Common_Chair_seat_baseColor.png"),
      require("../assets/models/chair/textures/Tex_Common_Chair_seat_normal.png"),
    ],
    scale: [0.5, 0.5, 0.5],
    type: "GLTF",
    displayName: "Chair",
    icon: require("../assets/images/chair_icon.png"),
    placeholder: () => (
      <ViroBox height={0.4} length={0.4} width={0.4} materials={["blue"]} />
    ),
  },
  table: {
    source: require("../assets/models/table/table.gltf"),
    resources: [
      require("../assets/models/table/scene.bin"),
      require("../assets/models/table/textures/Table-01_baseColor.png"),
      require("../assets/models/table/textures/Table-01_metallicRoughness.png"),
      require("../assets/models/table/textures/Table-01_normal.png"),
    ],
    scale: [1, 1, 1],
    type: "GLTF",
    displayName: "Table",
    icon: require("../assets/images/table_icon.png"),
    placeholder: () => (
      <ViroBox height={0.2} length={0.8} width={0.8} materials={["brown"]} />
    ),
  },
  sofa: {
    source: require("../assets/models/sofa/sofa.gltf"),
    resources: [
      require("../assets/models/sofa/scene.bin"),
      require("../assets/models/sofa/textures/Scene_-_Root_baseColor.png"),
      require("../assets/models/sofa/textures/Scene_-_Root_metallicRoughness.png"),
      require("../assets/models/sofa/textures/Scene_-_Root_normal.png"),
    ],
    scale: [1, 1, 1],
    type: "GLTF",
    displayName: "Sofa",
    icon: require("../assets/images/sofa_icon.png"),
    placeholder: () => (
      <ViroBox height={0.3} length={1.2} width={0.6} materials={["red"]} />
    ),
  },
};

const FurnitureARScene = () => {
  const [selectedFurniture, setSelectedFurniture] = useState("chair");
  const [placementValid, setPlacementValid] = useState(false);
  const [furnitureRotation, setFurnitureRotation] = useState([0, 0, 0]);
  const [placedFurniture, setPlacedFurniture] = useState([]);
  const [statusText, setStatusText] = useState("Initializing AR...");
  const [trackingState, setTrackingState] = useState(
    ViroTrackingStateConstants.TRACKING_UNAVAILABLE
  );
  const [debugInfo, setDebugInfo] = useState("Point at a textured surface");
  const [modelLoadStatus, setModelLoadStatus] = useState({});
  const [showUI, setShowUI] = useState(true);

  // AR initialization handler
  function onInitialized(state, reason) {
    console.log("AR Tracking State:", state, "Reason:", reason);
    setTrackingState(state);
    if (state === ViroTrackingStateConstants.TRACKING_NORMAL) {
      setStatusText("Point at a textured surface to place furniture");
      setDebugInfo("Tracking normal - ready to place");
    } else if (state === ViroTrackingStateConstants.TRACKING_LIMITED) {
      setStatusText("Move device slowly to detect surfaces");
      setDebugInfo("Tracking limited");
    } else {
      setStatusText("AR initialization failed. Restart app.");
      setDebugInfo("AR initialization failed");
    }
  }

  // Plane detection handlers
  function onAnchorFound(anchor) {
    console.log("Surface detected:", anchor);
    setPlacementValid(true);
    setStatusText(
      `Surface detected! Tap to place ${
        FURNITURE_CONFIG[selectedFurniture]?.displayName || "furniture"
      }`
    );
    setDebugInfo("Surface found - ready to place");
  }

  function onAnchorRemoved(anchor) {
    console.log("Surface lost:", anchor);
    setPlacementValid(false);
    setStatusText("Surface lost - move device to detect surfaces");
    setDebugInfo("Surface lost");
  }

  function onAnchorUpdated(anchor) {
    console.log("Surface updated:", anchor);
    if (anchor.alignment === "HorizontalUpward" && !placementValid) {
      setPlacementValid(true);
      setStatusText(
        `Surface detected! Tap to place ${
          FURNITURE_CONFIG[selectedFurniture]?.displayName || "furniture"
        }`
      );
      setDebugInfo("Surface found via update - ready to place");
    }
  }

  // Tap handler with limits
  const handleTap = (position, source) => {
    console.log("Tap event - Position:", position, "Source:", source);
    if (!position || !Array.isArray(position) || position.length !== 3) {
      const furnitureKeys = Object.keys(FURNITURE_CONFIG);
      const currentIndex = furnitureKeys.indexOf(selectedFurniture);
      const nextIndex = (currentIndex + 1) % furnitureKeys.length;
      const nextFurniture = furnitureKeys[nextIndex];
      setSelectedFurniture(nextFurniture);
      setStatusText(
        `Selected ${FURNITURE_CONFIG[nextFurniture].displayName}. Tap to place.`
      );
      setDebugInfo(`Selected: ${nextFurniture} (via tap)`);
      return;
    }
    if (!placementValid || !selectedFurniture) {
      setDebugInfo("Cannot place: No surface or no furniture selected");
      return;
    }
    if (placedFurniture.length >= 3) {
      setStatusText("Max 3 items placed to avoid performance issues.");
      return;
    }
    if (modelLoadStatus[selectedFurniture] === "loading") {
      setStatusText("Model is still loading, please wait.");
      return;
    }

    const newFurniture = {
      type: selectedFurniture,
      position: [position[0], position[1] + 0.01, position[2]],
      rotation: furnitureRotation,
      id: Date.now() + Math.random(),
    };
    setPlacedFurniture([...placedFurniture, newFurniture]);
    setStatusText(`Placed ${FURNITURE_CONFIG[selectedFurniture].displayName}`);
    setDebugInfo(
      `Placed at: ${position[0].toFixed(2)}, ${position[1].toFixed(
        2
      )}, ${position[2].toFixed(2)}`
    );
  };

  const handleFurnitureSelect = (furnitureKey) => {
    console.log("Selected furniture:", furnitureKey);
    setSelectedFurniture(furnitureKey);
    setStatusText(
      `Selected ${FURNITURE_CONFIG[furnitureKey].displayName}. Tap to place.`
    );
    setDebugInfo(`Selected: ${furnitureKey}`);
  };

  const rotateFurniture = () => {
    console.log("Rotating furniture");
    setFurnitureRotation([
      furnitureRotation[0],
      furnitureRotation[1] + 45,
      furnitureRotation[2],
    ]);
    setDebugInfo("Rotated furniture by 45 degrees");
  };

  const deleteLastFurniture = () => {
    console.log("Deleting last furniture");
    if (placedFurniture.length > 0) {
      setPlacedFurniture(placedFurniture.slice(0, -1));
      setStatusText("Removed last furniture");
      setDebugInfo("Deleted last furniture");
    }
  };

  const toggleUI = () => {
    console.log("Toggling UI visibility:", !showUI);
    setShowUI(!showUI);
  };

  const handleModelLoadStart = (furnitureType) => {
    console.log(`Started loading ${furnitureType}`);
    setModelLoadStatus((prev) => ({ ...prev, [furnitureType]: "loading" }));
    setStatusText(`Loading ${FURNITURE_CONFIG[furnitureType].displayName}...`);
  };

  const handleModelLoad = (furnitureType) => {
    console.log(`Model loaded: ${furnitureType}`);
    setModelLoadStatus((prev) => ({ ...prev, [furnitureType]: "loaded" }));
    setStatusText(
      `${FURNITURE_CONFIG[furnitureType].displayName} loaded successfully`
    );
    setDebugInfo(`Loaded: ${furnitureType}`);
  };

  const handleModelError = (furnitureType, error) => {
    console.error(
      `Error loading ${furnitureType}:`,
      error.message,
      error.stack
    );
    setModelLoadStatus((prev) => ({ ...prev, [furnitureType]: "error" }));
    setDebugInfo(`Failed to load ${furnitureType}: ${error.message}`);
    setStatusText(`Failed to load ${furnitureType} - using placeholder`);
  };

  const renderFurniture = (item) => {
    const config = FURNITURE_CONFIG[item.type];
    const loadStatus = modelLoadStatus[item.type];
    console.log(
      `Rendering ${item.type}, status: ${loadStatus || "not started"}`
    );
    return (
      <ViroNode key={item.id} position={item.position} rotation={item.rotation}>
        <Viro3DObject
          source={config.source}
          resources={config.resources}
          scale={config.scale}
          type={config.type}
          onLoadStart={() => handleModelLoadStart(item.type)}
          onLoadEnd={() => handleModelLoad(item.type)}
          onError={(error) => handleModelError(item.type, error)}
          animation={{ name: "fadeIn", run: true, loop: false }}
          ignoreEventHandling={true}
        />
        {loadStatus === "error" && (
          <>
            {config.placeholder()}
            <ViroText
              text={`Failed to load ${config.displayName}`}
              position={[0, 0.7, 0]}
              scale={[0.1, 0.1, 0.1]}
              style={{
                fontFamily: "Arial",
                fontSize: 12,
                color: "#FF0000",
                textAlign: "center",
              }}
            />
          </>
        )}
        <ViroText
          text={config.displayName}
          position={[0, 0.5, 0]}
          scale={[0.1, 0.1, 0.1]}
          style={{
            fontFamily: "Arial",
            fontSize: 18,
            color: "#FFFFFF",
            textAlign: "center",
            backgroundColor: "rgba(0,0,0,0.5)",
            padding: 0.1,
          }}
        />
      </ViroNode>
    );
  };

  const modelStatusText = Object.keys(FURNITURE_CONFIG)
    .map(
      (key) =>
        `${FURNITURE_CONFIG[key].displayName}: ${
          modelLoadStatus[key] || "not loaded"
        }`
    )
    .join(" | ");

  return (
    <ViroARScene onTrackingUpdated={onInitialized} onClick={handleTap}>
      <ViroAmbientLight color="#ffffff" intensity={100} />
      <ViroARPlaneSelector
        minHeight={0.05}
        minWidth={0.05}
        alignment="Horizontal"
        maxPlanes={1}
        onAnchorFound={onAnchorFound}
        onAnchorRemoved={onAnchorRemoved}
        onAnchorUpdated={onAnchorUpdated}
      >
        {selectedFurniture && FURNITURE_CONFIG[selectedFurniture] && (
          <ViroNode position={[0, 0.01, 0]} rotation={furnitureRotation}>
            <ViroBox
              height={0.01}
              length={0.2}
              width={0.2}
              materials={placementValid ? "placementIndicator" : "yellow"}
            />
            <Viro3DObject
              source={FURNITURE_CONFIG[selectedFurniture].source}
              resources={FURNITURE_CONFIG[selectedFurniture].resources}
              scale={FURNITURE_CONFIG[selectedFurniture].scale}
              type={FURNITURE_CONFIG[selectedFurniture].type}
              opacity={0.7}
              onLoadStart={() => handleModelLoadStart(selectedFurniture)}
              onLoadEnd={() => handleModelLoad(selectedFurniture)}
              onError={(error) => handleModelError(selectedFurniture, error)}
              animation={{ name: "fadeIn", run: true, loop: false }}
              ignoreEventHandling={true}
            />
            {modelLoadStatus[selectedFurniture] === "error" && (
              <>
                {FURNITURE_CONFIG[selectedFurniture].placeholder()}
                <ViroText
                  text={`Failed to load ${FURNITURE_CONFIG[selectedFurniture].displayName}`}
                  position={[0, 0.7, 0]}
                  scale={[0.1, 0.1, 0.1]}
                  style={{
                    fontFamily: "Arial",
                    fontSize: 12,
                    color: "#FF0000",
                    textAlign: "center",
                  }}
                />
              </>
            )}
          </ViroNode>
        )}
      </ViroARPlaneSelector>

      {placedFurniture.map(renderFurniture)}

      {showUI && (
        <ViroFlexView
          position={[0, 0, -0.5]}
          width={1.5}
          height={0.4}
          opacity={0.9}
          style={{
            flexDirection: "column",
            padding: 0.05,
            backgroundColor: "rgba(0,0,0,0.8)",
          }}
        >
          <ViroText
            text="Select Furniture:"
            width={1.4}
            height={0.1}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
          <ViroFlexView style={{ flexDirection: "row" }}>
            {Object.keys(FURNITURE_CONFIG).map((key) => (
              <ViroButton
                key={key}
                onClick={() => handleFurnitureSelect(key)}
                style={{
                  flex: 1,
                  margin: 0.02,
                  backgroundColor:
                    selectedFurniture === key ? "#4CAF50" : "#2196F3",
                }}
              >
                <ViroText
                  text={FURNITURE_CONFIG[key].displayName}
                  scale={[0.04, 0.04, 0.04]}
                  style={{
                    fontFamily: "Arial",
                    fontSize: 8,
                    color: "#FFFFFF",
                    textAlign: "center",
                  }}
                />
              </ViroButton>
            ))}
          </ViroFlexView>
          <ViroFlexView style={{ flexDirection: "row" }}>
            <ViroButton
              text="Rotate"
              onClick={rotateFurniture}
              style={{ flex: 1, margin: 0.02, backgroundColor: "#FF9800" }}
            />
            <ViroButton
              text="Delete Last"
              onClick={deleteLastFurniture}
              style={{ flex: 1, margin: 0.02, backgroundColor: "#F44336" }}
            />
            <ViroButton
              text="Toggle UI"
              onClick={toggleUI}
              style={{ flex: 1, margin: 0.02, backgroundColor: "#9C27B0" }}
            />
          </ViroFlexView>
        </ViroFlexView>
      )}

      <ViroText
        text={statusText}
        position={[0, 0.25, -0.5]}
        scale={[0.05, 0.05, 0.05]}
        style={{
          fontFamily: "Arial",
          fontSize: 10,
          color: "#FFFFFF",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.8)",
        }}
      />
      <ViroText
        text={debugInfo}
        position={[0, 0.15, -0.5]}
        scale={[0.04, 0.04, 0.04]}
        style={{
          fontFamily: "Arial",
          fontSize: 8,
          color: "#FFFF00",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.8)",
        }}
      />
      <ViroText
        text={modelStatusText}
        position={[0, 0.1, -0.5]}
        scale={[0.03, 0.03, 0.03]}
        style={{
          fontFamily: "Arial",
          fontSize: 6,
          color: "#00FF00",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.8)",
        }}
      />
    </ViroARScene>
  );
};

export default FurnitureARScene;

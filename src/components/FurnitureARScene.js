import React, { useState, useEffect } from "react";
import {
  ViroARScene,
  Viro3DObject,
  ViroText,
  ViroNode,
  ViroBox,
  ViroMaterials,
  ViroAnimations,
  ViroARPlaneSelector,
  ViroAmbientLight,
  ViroTrackingStateConstants,
} from "@reactvision/react-viro";

// Create materials (unchanged)
ViroMaterials.createMaterials({
  placementIndicator: { diffuseColor: "rgba(0, 255, 0, 0.5)" },
  blue: { diffuseColor: "rgba(0, 0, 255, 1.0)" },
  brown: { diffuseColor: "rgba(139, 69, 19, 1.0)" },
  red: { diffuseColor: "rgba(255, 0, 0, 1.0)" },
  yellow: { diffuseColor: "rgba(255, 255, 0, 1.0)" },
  button: { diffuseColor: "rgba(33, 150, 243, 0.8)" },
  buttonPressed: { diffuseColor: "rgba(76, 175, 80, 0.8)" },
  hitbox: { diffuseColor: "rgba(0, 0, 0, 0)" }, // Invisible hitbox
});

// Define animations (unchanged)
ViroAnimations.registerAnimations({
  fadeIn: {
    properties: { opacity: 1 },
    duration: 500,
  },
});

// Furniture configuration (unchanged)
const FURNITURE_CONFIG = {
  chair: {
    source: require("../assets/models/rustic_chair.glb"),
    resources: [],
    scale: [0.5, 0.5, 0.5],
    type: "GLB",
    displayName: "Chair",
    placeholder: () => (
      <ViroBox height={0.4} length={0.4} width={0.4} materials={["blue"]} />
    ),
  },
  table: {
    source: require("../assets/models/table.glb"),
    resources: [],
    scale: [1, 1, 1],
    type: "GLB",
    displayName: "Table",
    placeholder: () => (
      <ViroBox height={0.2} length={0.8} width={0.8} materials={["brown"]} />
    ),
  },
  sofa: {
    source: require("../assets/models/sofa.glb"),
    resources: [],
    scale: [1, 1, 1],
    type: "GLB",
    displayName: "Sofa",
    placeholder: () => (
      <ViroBox height={0.3} length={1.2} width={0.6} materials={["red"]} />
    ),
  },
};

const FurnitureARScene = () => {
  const [selectedFurniture, setSelectedFurniture] = useState("chair");
  const [placedFurniture, setPlacedFurniture] = useState([]);
  const [furnitureRotation, setFurnitureRotation] = useState([0, 0, 0]);
  const [placementValid, setPlacementValid] = useState(false);
  const [statusText, setStatusText] = useState("Initializing AR...");
  const [trackingState, setTrackingState] = useState(
    ViroTrackingStateConstants.TRACKING_UNAVAILABLE
  );
  const [debugInfo, setDebugInfo] = useState("Point at a textured floor");
  const [modelLoadStatus, setModelLoadStatus] = useState({});
  const [showUI, setShowUI] = useState(true);
  const [previewPosition, setPreviewPosition] = useState([0, 0, -1]);

  // FIX: Compute modelStatusText as state
  const [modelStatusText, setModelStatusText] = useState("");

  // Update modelStatusText when modelLoadStatus changes
  useEffect(() => {
    const statusText = Object.keys(FURNITURE_CONFIG)
      .map(
        (key) =>
          `${FURNITURE_CONFIG[key]?.displayName || key}: ${
            modelLoadStatus[key] || "not loaded"
          }`
      )
      .join(" | ");
    setModelStatusText(statusText);
    console.log("modelStatusText updated:", statusText);
  }, [modelLoadStatus]);

  // Preload models on mount (unchanged)
  useEffect(() => {
    Object.keys(FURNITURE_CONFIG).forEach((key) => {
      if (!modelLoadStatus[key]) {
        console.log(`Preloading model: ${key}`);
        handleModelLoadStart(key);
        setTimeout(() => {
          try {
            const source = FURNITURE_CONFIG[key].source;
            if (!source) throw new Error(`Invalid source for ${key}`);
            handleModelLoad(key);
          } catch (error) {
            handleModelError(key, error);
          }
        }, 1000);
      }
    });
  }, []);

  // Hit test for preview placement at screen center (increased interval, added debug)
  useEffect(() => {
    if (!placementValid) {
      setDebugInfo("No valid surface detected for preview");
      return;
    }
    const interval = setInterval(() => {
      this.sceneRef
        .performARHitTestWithPoint(0.5, 0.5)
        .then((results) => {
          if (
            results.length > 0 &&
            results[0].type === "ExistingPlaneUsingExtent"
          ) {
            setPreviewPosition(results[0].position);
            setDebugInfo(
              `Preview at: ${results[0].position
                .map((p) => p.toFixed(2))
                .join(", ")}`
            );
          } else {
            console.log("Hit test failed:", results);
            setDebugInfo("No valid hit test result - point at textured floor");
            setPreviewPosition([0, 0, -1]);
          }
        })
        .catch((error) => {
          console.error("Hit test error:", error);
          setDebugInfo("Hit test error: " + error.message);
        });
    }, 200); // Slower interval to reduce performance issues
    return () => clearInterval(interval);
  }, [placementValid]);

  function onInitialized(state, reason) {
    console.log("AR Tracking State:", state, "Reason:", reason);
    setTrackingState(state);
    if (state === ViroTrackingStateConstants.TRACKING_NORMAL) {
      setStatusText("Point at a textured floor to place furniture");
      setDebugInfo("Tracking normal - ready to place");
    } else if (state === ViroTrackingStateConstants.TRACKING_LIMITED) {
      setStatusText("Move to a well-lit area with textured floor");
      setDebugInfo("Tracking limited - check lighting and surface");
    } else {
      setStatusText("AR initialization failed. Restart app.");
      setDebugInfo("AR initialization failed");
      setPlacedFurniture([]);
    }
  }

  function onAnchorFound(anchor) {
    console.log("Anchor found:", anchor);
    setPlacementValid(true);
    const sizeText = anchor.size
      ? `Size: ${anchor.size.width.toFixed(2)}x${anchor.size.height.toFixed(
          2
        )}m`
      : "Size: unknown";
    setStatusText(
      `Floor detected! ${sizeText}. Tap to place ${
        FURNITURE_CONFIG[selectedFurniture]?.displayName || "furniture"
      }`
    );
    setDebugInfo(
      `Anchor position: ${
        anchor.position?.map((p) => p.toFixed(2)).join(", ") || "unknown"
      }`
    );
  }

  function onAnchorRemoved(anchor) {
    console.log("Surface lost:", anchor);
    setPlacementValid(false);
    setStatusText("Floor lost - point at a textured floor");
    setDebugInfo("Surface lost");
  }

  function onAnchorUpdated(anchor) {
    console.log("Anchor updated:", anchor);
    if (anchor.alignment === "HorizontalUpward") {
      setPlacementValid(true);
      const sizeText = anchor.size
        ? `Size: ${anchor.size.width.toFixed(2)}x${anchor.size.height.toFixed(
            2
          )}m`
        : "Size: unknown";
      setStatusText(
        `Floor updated! ${sizeText}. Tap to place ${
          FURNITURE_CONFIG[selectedFurniture]?.displayName || "furniture"
        }`
      );
      setDebugInfo(
        `Anchor updated at: ${
          anchor.position?.map((p) => p.toFixed(2)).join(", ") || "unknown"
        }`
      );
    }
  }

  const handleTap = (position, source) => {
    console.log(
      "Tap event - Position:",
      position?.map((p) => p.toFixed(2)),
      "Source:",
      source,
      "Valid:",
      placementValid
    );
    if (!placementValid) {
      setDebugInfo("Tap ignored: No valid floor detected");
      return;
    }
    if (placedFurniture.length >= 5) {
      setStatusText("Max 5 items placed to avoid performance issues.");
      return;
    }
    if (modelLoadStatus[selectedFurniture] !== "loaded") {
      setStatusText("Model is not loaded, please wait.");
      return;
    }

    // Place at previewPosition for consistency
    const placePos = previewPosition;
    if (!placePos || !Array.isArray(placePos) || placePos.length !== 3) {
      setDebugInfo("Invalid placement position");
      return;
    }

    const newFurniture = {
      type: selectedFurniture,
      position: placePos,
      rotation: furnitureRotation,
      id: Date.now() + Math.random(),
    };
    setPlacedFurniture([...placedFurniture, newFurniture]);
    setStatusText(`Placed ${FURNITURE_CONFIG[selectedFurniture].displayName}`);
    setDebugInfo(`Placed at: ${placePos.map((p) => p.toFixed(2)).join(", ")}`);
  };

  const handleFurnitureSelect = (furnitureKey) => {
    console.log("Selected furniture:", furnitureKey);
    setSelectedFurniture(furnitureKey);
    setStatusText(`Selected ${FURNITURE_CONFIG[furnitureKey].displayName}`);
  };

  const rotateFurniture = () => {
    if (placedFurniture.length === 0) {
      const newRotation = [
        furnitureRotation[0],
        (furnitureRotation[1] + 45) % 360,
        furnitureRotation[2],
      ];
      setFurnitureRotation(newRotation);
      setDebugInfo("Rotated preview by 45 degrees");
    } else {
      const updatedFurniture = [...placedFurniture];
      const lastIndex = updatedFurniture.length - 1;
      updatedFurniture[lastIndex] = {
        ...updatedFurniture[lastIndex],
        rotation: [
          updatedFurniture[lastIndex].rotation[0],
          (updatedFurniture[lastIndex].rotation[1] + 45) % 360,
          updatedFurniture[lastIndex].rotation[2],
        ],
      };
      setPlacedFurniture(updatedFurniture);
      setDebugInfo("Rotated last placed furniture by 45 degrees");
    }
  };

  const deleteLastFurniture = () => {
    console.log("Deleting last furniture");
    if (placedFurniture.length > 0) {
      setPlacedFurniture(placedFurniture.slice(0, -1));
      setStatusText("Deleted last furniture");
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
    if (!config) {
      console.error(`Invalid furniture config for type: ${item.type}`);
      return null;
    }
    const loadStatus = modelLoadStatus[item.type];
    console.log(
      `Rendering ${item.type}, status: ${loadStatus || "not started"}`
    );
    return (
      <ViroNode
        key={item.id}
        position={item.position}
        rotation={item.rotation}
        dragType="FixedToWorld"
        onDrag={(dragToPos, source) => {
          console.log(
            `onDrag triggered for ${item.type}: dragToPos=${dragToPos?.map(
              (p) => p.toFixed(2)
            )}, source=${source}`
          );
          if (dragToPos && Array.isArray(dragToPos) && dragToPos.length === 3) {
            const updatedFurniture = placedFurniture.map((f) =>
              f.id === item.id ? { ...f, position: dragToPos } : f
            );
            setPlacedFurniture(updatedFurniture);
            setDebugInfo(
              `Dragged ${config.displayName} to ${dragToPos
                .map((p) => p.toFixed(2))
                .join(", ")}`
            );
          }
        }}
        onRotate={(rotateState, rotationFactor, source) => {
          console.log(
            `Rotate gesture: state=${rotateState}, factor=${rotationFactor}`
          );
          if (rotateState === 2) {
            const updatedFurniture = placedFurniture.map((f) =>
              f.id === item.id
                ? {
                    ...f,
                    rotation: [
                      f.rotation[0],
                      (f.rotation[1] + rotationFactor) % 360,
                      f.rotation[2],
                    ],
                  }
                : f
            );
            setPlacedFurniture(updatedFurniture);
            setDebugInfo(
              `Rotated ${config.displayName} by ${rotationFactor.toFixed(
                2
              )} degrees`
            );
          }
        }}
        onTouch={(touchState, touchPos, source) => {
          console.log(
            `Touch on ${item.type}: state=${touchState}, pos=${touchPos}`
          );
        }}
        onClick={() =>
          console.log(`Clicked on ${item.type} - touch registered`)
        }
      >
        <ViroBox
          height={2}
          length={2}
          width={2}
          materials={["hitbox"]}
          ignoreEventHandling={false}
        />
        <Viro3DObject
          source={config.source}
          resources={config.resources}
          scale={config.scale}
          type={config.type}
          onLoadStart={() => handleModelLoadStart(item.type)}
          onLoadEnd={() => handleModelLoad(item.type)}
          onError={(error) => handleModelError(item.type, error)}
          animation={{ name: "fadeIn", run: true, loop: false }}
        />
        {loadStatus !== "loaded" && (
          <>
            {config.placeholder()}
            <ViroText
              text={
                loadStatus === "error"
                  ? `Failed to load ${config.displayName}`
                  : `Loading ${config.displayName}...`
              }
              position={[0, 0.7, 0]}
              scale={[0.1, 0.1, 0.1]}
              style={{
                fontFamily: "Arial",
                fontSize: 12,
                color: loadStatus === "error" ? "#FF0000" : "#FFFFFF",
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

  const renderUI = () => {
    if (!showUI) return null;
    return (
      <ViroNode position={[0, -0.3, -0.5]} ignoreEventHandling={true}>
        {["chair", "table", "sofa"].map((key, index) => (
          <ViroNode
            key={key}
            position={[-0.3 + index * 0.3, 0, 0]}
            onClick={() => handleFurnitureSelect(key)}
            ignoreEventHandling={false}
          >
            <ViroBox
              height={0.05}
              length={0.2}
              width={0.05}
              materials={selectedFurniture === key ? "buttonPressed" : "button"}
            />
            <ViroText
              text={key.charAt(0).toUpperCase() + key.slice(1)}
              position={[0, 0.07, 0]}
              scale={[0.05, 0.05, 0.05]}
              style={{
                fontFamily: "Arial",
                fontSize: 12,
                color: "#FFFFFF",
                textAlign: "center",
              }}
            />
          </ViroNode>
        ))}
        <ViroNode
          position={[-0.3, -0.1, 0]}
          onClick={rotateFurniture}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.2}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="Rotate"
            position={[0, 0.07, 0]}
            scale={[0.05, 0.05, 0.05]}
            style={{
              fontFamily: "Arial",
              fontSize: 12,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>
        <ViroNode
          position={[0, -0.1, 0]}
          onClick={deleteLastFurniture}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.2}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="Delete Last"
            position={[0, 0.07, 0]}
            scale={[0.05, 0.05, 0.05]}
            style={{
              fontFamily: "Arial",
              fontSize: 12,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>
        <ViroNode
          position={[0.3, -0.1, 0]}
          onClick={toggleUI}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.2}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="Toggle UI"
            position={[0, 0.07, 0]}
            scale={[0.05, 0.05, 0.05]}
            style={{
              fontFamily: "Arial",
              fontSize: 12,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>
      </ViroNode>
    );
  };

  if (!selectedFurniture || !FURNITURE_CONFIG[selectedFurniture]) {
    console.error(`Invalid selectedFurniture: ${selectedFurniture}`);
    return (
      <ViroARScene
        onTrackingUpdated={onInitialized}
        anchorDetectionTypes={"PlanesHorizontal"}
      >
        <ViroText
          text="Select a valid furniture item to begin"
          position={[0, 0, -0.5]}
          scale={[0.05, 0.05, 0.05]}
          style={{
            fontFamily: "Arial",
            fontSize: 10,
            color: "#FFFFFF",
            textAlign: "center",
            backgroundColor: "rgba(0,0,0,0.8)",
          }}
        />
        {renderUI()}
      </ViroARScene>
    );
  }

  return (
    <ViroARScene
      ref={(ref) => {
        this.sceneRef = ref;
      }}
      onTrackingUpdated={onInitialized}
      anchorDetectionTypes={"PlanesHorizontal"}
    >
      <ViroAmbientLight color="#ffffff" intensity={300} />
      <ViroARPlaneSelector
        minHeight={0.2}
        minWidth={0.2}
        alignment="Horizontal"
        maxPlanes={1}
        onAnchorFound={onAnchorFound}
        onAnchorRemoved={onAnchorRemoved}
        onAnchorUpdated={onAnchorUpdated}
        onClick={handleTap}
      >
        {FURNITURE_CONFIG[selectedFurniture] && (
          <ViroNode position={previewPosition} rotation={furnitureRotation}>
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
            {modelLoadStatus[selectedFurniture] !== "loaded" && (
              <>
                {FURNITURE_CONFIG[selectedFurniture].placeholder()}
                <ViroText
                  text={
                    modelLoadStatus[selectedFurniture] === "error"
                      ? `Failed to load ${FURNITURE_CONFIG[selectedFurniture].displayName}`
                      : `Loading ${FURNITURE_CONFIG[selectedFurniture].displayName}...`
                  }
                  position={[0, 0.7, 0]}
                  scale={[0.1, 0.1, 0.1]}
                  style={{
                    fontFamily: "Arial",
                    fontSize: 12,
                    color:
                      modelLoadStatus[selectedFurniture] === "error"
                        ? "#FF0000"
                        : "#FFFFFF",
                    textAlign: "center",
                  }}
                />
              </>
            )}
          </ViroNode>
        )}
      </ViroARPlaneSelector>

      {placedFurniture.map((item) => renderFurniture(item))}

      <ViroText
        text={statusText || "Status unavailable"}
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
        text="Point center to place, tap floor to confirm. Long-press to drag, twist fingers to rotate."
        position={[0, 0.2, -0.5]}
        scale={[0.03, 0.03, 0.03]}
        style={{
          fontFamily: "Arial",
          fontSize: 8,
          color: "#FFFF00",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.8)",
        }}
      />
      <ViroText
        text={debugInfo || "Debug info unavailable"}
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
        text={modelStatusText || "No model status available"}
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
      {renderUI()}
    </ViroARScene>
  );
};

export default FurnitureARScene;

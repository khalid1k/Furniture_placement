import React, { useState, useEffect, useRef } from "react";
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
  ViroARImageMarker,
  ViroARTrackingTargets,
} from "@reactvision/react-viro";

// Create materials
ViroMaterials.createMaterials({
  placementIndicator: {
    diffuseColor: "rgba(0, 255, 0, 0.7)",
    lightingModel: "Constant",
  },
  placementInvalid: {
    diffuseColor: "rgba(255, 0, 0, 0.7)",
    lightingModel: "Constant",
  },
  blue: { diffuseColor: "rgba(0, 0, 255, 1.0)" },
  brown: { diffuseColor: "rgba(139, 69, 19, 1.0)" },
  red: { diffuseColor: "rgba(255, 0, 0, 1.0)" },
  yellow: { diffuseColor: "rgba(255, 255, 0, 1.0)" },
  button: {
    diffuseColor: "rgba(33, 150, 243, 0.9)",
    lightingModel: "Constant",
  },
  buttonPressed: {
    diffuseColor: "rgba(76, 175, 80, 0.9)",
    lightingModel: "Constant",
  },
  hitbox: {
    diffuseColor: "rgba(255, 255, 255, 0.1)",
    lightingModel: "Constant",
  },
  selected: {
    diffuseColor: "rgba(255, 255, 0, 0.4)",
    lightingModel: "Constant",
  },
  crosshair: {
    diffuseColor: "rgba(255, 255, 255, 0.9)",
    lightingModel: "Constant",
  },
});

// Define animations
ViroAnimations.registerAnimations({
  fadeIn: {
    properties: { opacity: 1 },
    duration: 500,
  },
  pulse: {
    properties: { scaleX: 1.1, scaleY: 1.1, scaleZ: 1.1 },
    duration: 1000,
  },
  bounce: {
    properties: { positionY: "+=0.1" },
    duration: 500,
  },
});

// Furniture configuration
const FURNITURE_CONFIG = {
  chair: {
    source: require("../assets/models/rustic_chair.glb"),
    resources: [],
    scale: [0.5, 0.5, 0.5],
    type: "GLB",
    displayName: "Chair",
    boundingBox: { width: 0.4, height: 0.8, depth: 0.4 },
    placeholder: () => (
      <ViroBox
        height={0.8}
        length={0.4}
        width={0.4}
        materials={["blue"]}
        ignoreEventHandling={true}
      />
    ),
  },
  table: {
    source: require("../assets/models/table.glb"),
    resources: [],
    scale: [1, 1, 1],
    type: "GLB",
    displayName: "Table",
    boundingBox: { width: 0.8, height: 0.7, depth: 0.8 },
    placeholder: () => (
      <ViroBox
        height={0.7}
        length={0.8}
        width={0.8}
        materials={["brown"]}
        ignoreEventHandling={true}
      />
    ),
  },
  sofa: {
    source: require("../assets/models/sofa.glb"),
    resources: [],
    scale: [1, 1, 1],
    type: "GLB",
    displayName: "Sofa",
    boundingBox: { width: 1.2, height: 0.8, depth: 0.6 },
    placeholder: () => (
      <ViroBox
        height={0.8}
        length={1.2}
        width={0.6}
        materials={["red"]}
        ignoreEventHandling={true}
      />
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
  const [modelStatusText, setModelStatusText] = useState("");
  const [selectedFurnitureId, setSelectedFurnitureId] = useState(null);
  const [lastValidPosition, setLastValidPosition] = useState(null);
  const [anchorPosition, setAnchorPosition] = useState(null);
  const [detectedPlanes, setDetectedPlanes] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartPosition, setDragStartPosition] = useState(null);
  const [placementMode, setPlacementMode] = useState("raycast"); // "raycast" or "tap"
  const [showCrosshair, setShowCrosshair] = useState(true);

  // Use useRef instead of this.sceneRef
  const sceneRef = useRef(null);
  const hitTestIntervalRef = useRef(null);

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
  }, [modelLoadStatus]);

  // Preload models on mount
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

  // Enhanced continuous hit testing with 360-degree support
  useEffect(() => {
    if (hitTestIntervalRef.current) {
      clearInterval(hitTestIntervalRef.current);
    }

    if (
      sceneRef.current &&
      trackingState === ViroTrackingStateConstants.TRACKING_NORMAL &&
      !isDragging
    ) {
      hitTestIntervalRef.current = setInterval(() => {
        if (sceneRef.current && sceneRef.current.performARHitTestWithPoint) {
          // Use screen center for hit testing
          sceneRef.current
            .performARHitTestWithPoint(0.5, 0.5)
            .then((results) => {
              if (results && results.length > 0) {
                // Find the best hit result - prioritize existing planes
                const validResult =
                  results.find(
                    (result) =>
                      result.type === "ExistingPlaneUsingExtent" ||
                      result.type === "ExistingPlane"
                  ) ||
                  results.find(
                    (result) =>
                      result.type === "EstimatedHorizontalPlane" ||
                      result.type === "FeaturePoint"
                  );

                if (
                  validResult &&
                  validResult.position &&
                  Array.isArray(validResult.position)
                ) {
                  const position = validResult.position;

                  // More strict validation for position values
                  const isValidPos =
                    position.length === 3 &&
                    position.every(
                      (coord) =>
                        typeof coord === "number" &&
                        !isNaN(coord) &&
                        isFinite(coord) &&
                        Math.abs(coord) < 20 // Reduced range for better stability
                    );

                  // Additional check: ensure reasonable Y coordinate (not too high/low)
                  const isReasonableY = Math.abs(position[1]) < 3.0;

                  if (isValidPos && isReasonableY) {
                    // Smooth position updates to prevent jitter
                    const newPosition = [...position];
                    if (lastValidPosition) {
                      const distance = Math.sqrt(
                        Math.pow(newPosition[0] - lastValidPosition[0], 2) +
                          Math.pow(newPosition[2] - lastValidPosition[2], 2)
                      );

                      // Only update if movement is reasonable (not jumping around)
                      if (distance < 0.5) {
                        setPreviewPosition(newPosition);
                        setLastValidPosition(newPosition);
                        setPlacementValid(true);
                        setDebugInfo(
                          `Target: ${position
                            .map((p) => p.toFixed(2))
                            .join(", ")} (${validResult.type})`
                        );
                      }
                    } else {
                      setPreviewPosition(newPosition);
                      setLastValidPosition(newPosition);
                      setPlacementValid(true);
                      setDebugInfo(
                        `Target: ${position
                          .map((p) => p.toFixed(2))
                          .join(", ")} (${validResult.type})`
                      );
                    }
                  } else {
                    console.warn(
                      "Invalid or unreasonable hit position:",
                      position
                    );
                    setPlacementValid(false);
                    setDebugInfo(
                      `Invalid surface position (Y=${position[1]?.toFixed(2)})`
                    );
                  }
                } else {
                  setPlacementValid(false);
                  setDebugInfo("No horizontal plane found - point at floor");
                  // Keep last valid position for preview
                  if (lastValidPosition) {
                    setPreviewPosition([...lastValidPosition]);
                  }
                }
              } else {
                setPlacementValid(false);
                setDebugInfo("No surface detected - move to textured area");
                if (lastValidPosition) {
                  setPreviewPosition([...lastValidPosition]);
                }
              }
            })
            .catch((error) => {
              console.error("Hit test error:", error);
              setPlacementValid(false);
              setDebugInfo(
                `Hit test error: ${
                  error.message?.substring(0, 30) || "Unknown"
                }`
              );
            });
        }
      }, 150); // Slightly slower for better stability
    }

    return () => {
      if (hitTestIntervalRef.current) {
        clearInterval(hitTestIntervalRef.current);
      }
    };
  }, [trackingState, isDragging, lastValidPosition]);

  function onInitialized(state, reason) {
    console.log("AR Tracking State:", state, "Reason:", reason);
    setTrackingState(state);
    if (state === ViroTrackingStateConstants.TRACKING_NORMAL) {
      setStatusText("Point at floor to place furniture");
      setDebugInfo("AR ready - point camera at textured floor");
    } else if (state === ViroTrackingStateConstants.TRACKING_LIMITED) {
      setStatusText("Move to well-lit area with textured floor");
      setDebugInfo("Tracking limited - need better lighting/surface");
    } else {
      setStatusText("AR not available - check permissions");
      setDebugInfo("AR initialization failed");
    }
  }

  function onAnchorFound(anchor) {
    console.log("Floor plane found:", anchor);
    const newPlane = {
      id: anchor.anchorId || Date.now(),
      position: anchor.position,
      size: anchor.size,
      alignment: anchor.alignment,
    };

    setDetectedPlanes((prev) => {
      const exists = prev.find((p) => p.id === newPlane.id);
      return exists ? prev : [...prev, newPlane];
    });

    setAnchorPosition([...anchor.position]);
    setPlacementValid(true);
    const sizeText = anchor.size
      ? `${anchor.size.width.toFixed(1)}x${anchor.size.height.toFixed(1)}m`
      : "unknown size";
    setStatusText(
      `Floor detected (${sizeText}) - Ready to place ${
        FURNITURE_CONFIG[selectedFurniture]?.displayName || "furniture"
      }`
    );
    setDebugInfo(
      `Plane found at: ${anchor.position?.map((p) => p.toFixed(2)).join(", ")}`
    );
  }

  function onAnchorRemoved(anchor) {
    console.log("Floor plane lost:", anchor);
    setDetectedPlanes((prev) => prev.filter((p) => p.id !== anchor.anchorId));

    if (detectedPlanes.length <= 1) {
      setPlacementValid(false);
      setAnchorPosition(null);
      setStatusText("Floor lost - point at textured surface");
      setDebugInfo("Surface tracking lost");
    }
  }

  function onAnchorUpdated(anchor) {
    console.log("Floor plane updated:", anchor);
    if (
      anchor.alignment === "HorizontalUpward" ||
      anchor.alignment === "Horizontal"
    ) {
      setDetectedPlanes((prev) =>
        prev.map((p) =>
          p.id === anchor.anchorId
            ? { ...p, position: anchor.position, size: anchor.size }
            : p
        )
      );
      setAnchorPosition([...anchor.position]);
      setPlacementValid(true);
    }
  }

  // Enhanced tap handling for precise placement
  const handleTap = (position, source) => {
    console.log("Tap event:", { position, source, placementValid });

    if (!placementValid) {
      setDebugInfo("Cannot place - no valid surface detected");
      return;
    }

    if (placedFurniture.length >= 15) {
      setStatusText("Maximum 15 items to maintain performance");
      return;
    }

    if (modelLoadStatus[selectedFurniture] !== "loaded") {
      setStatusText("Please wait - model still loading");
      return;
    }
    // Prefer tap-provided world position when available for precise placement
    let placePos = null;
    if (
      Array.isArray(position) &&
      position.length === 3 &&
      position.every((n) => typeof n === "number" && isFinite(n))
    ) {
      placePos = [...position];
    } else {
      // Fallback to current preview position from center-screen hit test
      placePos = previewPosition || lastValidPosition || anchorPosition;
    }
    if (!placePos || !Array.isArray(placePos) || placePos.length !== 3) {
      setDebugInfo("Invalid placement position");
      return;
    }

    // Check for collisions with existing furniture
    const config = FURNITURE_CONFIG[selectedFurniture];
    const hasCollision = placedFurniture.some((item) => {
      const distance = Math.sqrt(
        Math.pow(item.position[0] - placePos[0], 2) +
          Math.pow(item.position[2] - placePos[2], 2)
      );
      return distance < 0.5; // Minimum 50cm separation
    });

    if (hasCollision) {
      setStatusText("Too close to existing furniture - move to empty space");
      setDebugInfo("Collision detected - choose different location");
      return;
    }

    const newFurniture = {
      type: selectedFurniture,
      position: [...placePos],
      rotation: [...furnitureRotation],
      id: `furniture_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      isSelected: true,
    };

    // Deselect all other furniture
    const updatedExisting = placedFurniture.map((item) => ({
      ...item,
      isSelected: false,
    }));

    setPlacedFurniture([...updatedExisting, newFurniture]);
    setSelectedFurnitureId(newFurniture.id);
    setStatusText(
      `Placed ${config.displayName} - drag to move, rotate with buttons`
    );
    setDebugInfo(`Placed at: ${placePos.map((p) => p.toFixed(2)).join(", ")}`);
  };

  const handleFurnitureSelect = (furnitureKey) => {
    console.log("Selected furniture type:", furnitureKey);
    setSelectedFurniture(furnitureKey);
    setStatusText(
      `Selected ${FURNITURE_CONFIG[furnitureKey].displayName} - point at floor to place`
    );
    setSelectedFurnitureId(null); // Clear object selection when changing type
  };

  const rotateFurniture = (degrees = 45) => {
    if (selectedFurnitureId) {
      // Rotate selected furniture
      const updatedFurniture = placedFurniture.map((f) =>
        f.id === selectedFurnitureId
          ? {
              ...f,
              rotation: [
                f.rotation[0],
                (f.rotation[1] + degrees) % 360,
                f.rotation[2],
              ],
            }
          : f
      );
      setPlacedFurniture(updatedFurniture);
      setDebugInfo(`Rotated selected furniture by ${degrees}°`);
    } else {
      // Rotate preview
      const newRotation = [
        furnitureRotation[0],
        (furnitureRotation[1] + degrees) % 360,
        furnitureRotation[2],
      ];
      setFurnitureRotation(newRotation);
      setDebugInfo(`Rotated preview by ${degrees}°`);
    }
  };

  const deleteSelectedFurniture = () => {
    if (selectedFurnitureId) {
      const updatedFurniture = placedFurniture.filter(
        (f) => f.id !== selectedFurnitureId
      );
      setPlacedFurniture(updatedFurniture);
      setSelectedFurnitureId(null);
      setStatusText("Deleted selected furniture");
      setDebugInfo("Furniture deleted");
    } else if (placedFurniture.length > 0) {
      // Delete last placed if none selected
      const updated = placedFurniture.slice(0, -1);
      setPlacedFurniture(updated);
      setStatusText("Deleted last placed furniture");
      setDebugInfo("Last furniture deleted");
    }
  };

  const clearAllFurniture = () => {
    setPlacedFurniture([]);
    setSelectedFurnitureId(null);
    setStatusText("All furniture cleared");
    setDebugInfo("Scene cleared");
  };

  const toggleUI = () => {
    setShowUI(!showUI);
  };

  const toggleCrosshair = () => {
    setShowCrosshair(!showCrosshair);
  };

  const handleModelLoadStart = (furnitureType) => {
    console.log(`Loading ${furnitureType}...`);
    setModelLoadStatus((prev) => ({ ...prev, [furnitureType]: "loading" }));
  };

  const handleModelLoad = (furnitureType) => {
    console.log(`Model loaded: ${furnitureType}`);
    setModelLoadStatus((prev) => ({ ...prev, [furnitureType]: "loaded" }));
    setDebugInfo(`${FURNITURE_CONFIG[furnitureType].displayName} ready`);
  };

  const handleModelError = (furnitureType, error) => {
    console.error(`Error loading ${furnitureType}:`, error);
    setModelLoadStatus((prev) => ({ ...prev, [furnitureType]: "error" }));
    setDebugInfo(`Failed to load ${furnitureType}`);
  };

  // Enhanced furniture rendering with improved drag functionality
  const renderFurniture = (item) => {
    const config = FURNITURE_CONFIG[item.type];
    if (!config) return null;

    const loadStatus = modelLoadStatus[item.type];
    const isSelected = selectedFurnitureId === item.id;

    const handleDrag = (dragToPos) => {
      console.log(`Dragging ${item.type} to:`, dragToPos);

      if (dragToPos && Array.isArray(dragToPos) && dragToPos.length === 3) {
        const isValidPosition = dragToPos.every(
          (coord) =>
            typeof coord === "number" &&
            !isNaN(coord) &&
            isFinite(coord) &&
            Math.abs(coord) < 100
        );

        if (isValidPosition) {
          setPlacedFurniture((prevFurniture) =>
            prevFurniture.map((f) =>
              f.id === item.id ? { ...f, position: [...dragToPos] } : f
            )
          );
          setDebugInfo(
            `${config.displayName} moved to ${dragToPos
              .map((p) => p.toFixed(2))
              .join(", ")}`
          );
          setIsDragging(true);
          setTimeout(() => setIsDragging(false), 500);
        }
      }
    };

    return (
      <ViroNode
        key={item.id}
        position={item.position}
        rotation={item.rotation}
        dragType="FixedToWorld"
        onDrag={(dragToPos) => handleDrag(dragToPos)}
        onPinch={(pinchState, scaleFactor, source) => {
          if (pinchState === 2) {
            // Pinching
            const currentItem = placedFurniture.find((f) => f.id === item.id);
            if (currentItem) {
              const newScale = currentItem.scale || config.scale;
              const updatedScale = newScale.map((s) =>
                Math.max(0.1, Math.min(2.0, s * scaleFactor))
              );

              setPlacedFurniture((prevFurniture) =>
                prevFurniture.map((f) =>
                  f.id === item.id ? { ...f, scale: updatedScale } : f
                )
              );
              setDebugInfo(
                `Scaled ${config.displayName} to ${(scaleFactor * 100).toFixed(
                  0
                )}%`
              );
            }
          }
        }}
        onRotate={(rotateState, rotationFactor, source) => {
          if (
            rotateState === 2 &&
            typeof rotationFactor === "number" &&
            !isNaN(rotationFactor)
          ) {
            setPlacedFurniture((prevFurniture) =>
              prevFurniture.map((f) =>
                f.id === item.id
                  ? {
                      ...f,
                      rotation: [
                        f.rotation[0],
                        (f.rotation[1] + rotationFactor * 2) % 360, // More sensitive rotation
                        f.rotation[2],
                      ],
                    }
                  : f
              )
            );
            setDebugInfo(
              `Rotating ${config.displayName} by ${rotationFactor.toFixed(1)}°`
            );
          }
        }}
        onClick={() => {
          console.log(`Selected ${item.type} (id: ${item.id})`);
          // Deselect all others, select this one
          const updated = placedFurniture.map((f) => ({
            ...f,
            isSelected: f.id === item.id,
          }));
          setPlacedFurniture(updated);
          setSelectedFurnitureId(item.id);
          setStatusText(`Selected ${config.displayName} - drag to move`);
          setDebugInfo(`Selected: ${item.id}`);
        }}
      >
        {/* Selection indicator - larger and more visible */}
        {isSelected && (
          <ViroBox
            height={config.boundingBox.height + 0.2}
            length={config.boundingBox.depth + 0.2}
            width={config.boundingBox.width + 0.2}
            materials={["selected"]}
            ignoreEventHandling={true}
            position={[0, config.boundingBox.height / 2, 0]}
            animation={{ name: "pulse", run: true, loop: true }}
          />
        )}

        {/* Drag hitbox - invisible but larger for easier interaction */}
        <ViroBox
          height={config.boundingBox.height + 0.1}
          length={config.boundingBox.depth + 0.1}
          width={config.boundingBox.width + 0.1}
          materials={["hitbox"]}
          position={[0, config.boundingBox.height / 2, 0]}
          ignoreEventHandling={false}
          dragType="FixedToWorld"
          onDrag={(dragToPos) => handleDrag(dragToPos)}
        />

        {/* Main 3D model or placeholder */}
        {loadStatus === "loaded" ? (
          <Viro3DObject
            source={config.source}
            resources={config.resources}
            scale={item.scale || config.scale}
            type={config.type}
            animation={{ name: "fadeIn", run: true, loop: false }}
            ignoreEventHandling={false}
            dragType="FixedToWorld"
            onDrag={(dragToPos) => handleDrag(dragToPos)}
          />
        ) : (
          config.placeholder()
        )}

        {/* Object label */}
        <ViroText
          text={config.displayName}
          position={[0, config.boundingBox.height + 0.1, 0]}
          scale={[0.1, 0.1, 0.1]}
          style={{
            fontFamily: "Arial",
            fontSize: 14,
            color: isSelected ? "#FFFF00" : "#FFFFFF",
            textAlign: "center",
          }}
          ignoreEventHandling={true}
        />

        {/* Loading indicator */}
        {loadStatus === "loading" && (
          <ViroText
            text="Loading..."
            position={[0, config.boundingBox.height / 2, 0]}
            scale={[0.08, 0.08, 0.08]}
            style={{
              fontFamily: "Arial",
              fontSize: 12,
              color: "#00FF00",
              textAlign: "center",
            }}
            ignoreEventHandling={true}
          />
        )}
      </ViroNode>
    );
  };

  // Enhanced UI with more controls
  const renderUI = () => {
    if (!showUI) return null;

    return (
      <ViroNode position={[0, -0.35, -0.6]} ignoreEventHandling={true}>
        {/* Furniture selection buttons */}
        {["chair", "table", "sofa"].map((key, index) => (
          <ViroNode
            key={key}
            position={[-0.4 + index * 0.4, 0.1, 0]}
            onClick={() => handleFurnitureSelect(key)}
            ignoreEventHandling={false}
          >
            <ViroBox
              height={0.06}
              length={0.25}
              width={0.06}
              materials={selectedFurniture === key ? "buttonPressed" : "button"}
            />
            <ViroText
              text={key.charAt(0).toUpperCase() + key.slice(1)}
              position={[0, 0.08, 0]}
              scale={[0.06, 0.06, 0.06]}
              style={{
                fontFamily: "Arial",
                fontSize: 10,
                color: "#FFFFFF",
                textAlign: "center",
              }}
            />
          </ViroNode>
        ))}

        {/* Control buttons - first row */}
        <ViroNode
          position={[-0.4, -0.05, 0]}
          onClick={() => rotateFurniture(45)}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.18}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="↻ 45°"
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>

        <ViroNode
          position={[-0.2, -0.05, 0]}
          onClick={() => rotateFurniture(90)}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.18}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="↻ 90°"
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>

        <ViroNode
          position={[0, -0.05, 0]}
          onClick={deleteSelectedFurniture}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.18}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="Delete"
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>

        <ViroNode
          position={[0.2, -0.05, 0]}
          onClick={clearAllFurniture}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.18}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="Clear All"
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>

        {/* Second row of controls */}
        <ViroNode
          position={[-0.2, -0.15, 0]}
          onClick={toggleCrosshair}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.18}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text={showCrosshair ? "Hide +" : "Show +"}
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>

        <ViroNode
          position={[0, -0.15, 0]}
          onClick={toggleUI}
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.18}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="Hide UI"
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>

        <ViroNode
          position={[0.2, -0.15, 0]}
          onClick={() =>
            setPlacementMode(placementMode === "raycast" ? "tap" : "raycast")
          }
          ignoreEventHandling={false}
        >
          <ViroBox
            height={0.05}
            length={0.18}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text={placementMode === "raycast" ? "Ray Mode" : "Tap Mode"}
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>
      </ViroNode>
    );
  };

  // Show minimal UI when hidden
  const renderMinimalUI = () => {
    if (showUI) return null;
    return (
      <ViroNode position={[0.4, -0.4, -0.6]} ignoreEventHandling={false}>
        <ViroNode onClick={toggleUI}>
          <ViroBox
            height={0.05}
            length={0.15}
            width={0.05}
            materials={["button"]}
          />
          <ViroText
            text="Show UI"
            position={[0, 0.06, 0]}
            scale={[0.04, 0.04, 0.04]}
            style={{
              fontFamily: "Arial",
              fontSize: 10,
              color: "#FFFFFF",
              textAlign: "center",
            }}
          />
        </ViroNode>
      </ViroNode>
    );
  };

  // Render crosshair for precise placement
  const renderCrosshair = () => {
    if (!showCrosshair) return null;
    return (
      <ViroNode position={[0, 0, -0.8]} ignoreEventHandling={true}>
        {/* Horizontal line */}
        <ViroBox
          height={0.002}
          length={0.08}
          width={0.002}
          materials={["crosshair"]}
        />
        {/* Vertical line */}
        <ViroBox
          height={0.08}
          length={0.002}
          width={0.002}
          materials={["crosshair"]}
        />
        {/* Center dot */}
        <ViroBox
          height={0.008}
          length={0.008}
          width={0.008}
          materials={["crosshair"]}
        />
      </ViroNode>
    );
  };

  // Render placement indicator on detected planes
  const renderPlacementIndicator = () => {
    if (!previewPosition || !FURNITURE_CONFIG[selectedFurniture] || isDragging)
      return null;

    const config = FURNITURE_CONFIG[selectedFurniture];
    return (
      <ViroNode position={previewPosition} rotation={furnitureRotation}>
        {/* Placement circle */}
        <ViroBox
          height={0.01}
          length={config.boundingBox.width + 0.1}
          width={config.boundingBox.depth + 0.1}
          materials={placementValid ? "placementIndicator" : "placementInvalid"}
          animation={{ name: "pulse", run: true, loop: true }}
        />

        {/* Preview model with transparency */}
        {modelLoadStatus[selectedFurniture] === "loaded" ? (
          <Viro3DObject
            source={config.source}
            resources={config.resources}
            scale={config.scale}
            type={config.type}
            opacity={0.6}
            ignoreEventHandling={true}
            animation={{ name: "bounce", run: true, loop: true }}
          />
        ) : (
          <ViroNode opacity={0.6}>{config.placeholder()}</ViroNode>
        )}

        {/* Distance indicator */}
        {previewPosition && (
          <ViroText
            text={`${Math.sqrt(
              Math.pow(previewPosition[0], 2) + Math.pow(previewPosition[2], 2)
            ).toFixed(1)}m away`}
            position={[0, config.boundingBox.height + 0.3, 0]}
            scale={[0.08, 0.08, 0.08]}
            style={{
              fontFamily: "Arial",
              fontSize: 12,
              color: placementValid ? "#00FF00" : "#FF0000",
              textAlign: "center",
            }}
            ignoreEventHandling={true}
          />
        )}
      </ViroNode>
    );
  };

  if (!selectedFurniture || !FURNITURE_CONFIG[selectedFurniture]) {
    return (
      <ViroARScene
        onTrackingUpdated={onInitialized}
        anchorDetectionTypes={"PlanesHorizontal"}
        onClick={handleTap}
      >
        <ViroAmbientLight color="#ffffff" intensity={400} />
        <ViroText
          text="Select furniture to begin"
          position={[0, 0, -0.5]}
          scale={[0.05, 0.05, 0.05]}
          style={{
            fontFamily: "Arial",
            fontSize: 12,
            color: "#FFFFFF",
            textAlign: "center",
          }}
        />
        {renderUI()}
        {renderMinimalUI()}
      </ViroARScene>
    );
  }

  return (
    <ViroARScene
      ref={sceneRef}
      onTrackingUpdated={onInitialized}
      anchorDetectionTypes={"PlanesHorizontal"}
      onClick={handleTap}
    >
      {/* Enhanced lighting for better model visibility */}
      <ViroAmbientLight color="#ffffff" intensity={400} />

      {/* Enhanced plane selector with better detection */}
      <ViroARPlaneSelector
        minHeight={0.1}
        minWidth={0.1}
        alignment="Horizontal"
        maxPlanes={10} // Allow detection of multiple floor areas
        onAnchorFound={onAnchorFound}
        onAnchorRemoved={onAnchorRemoved}
        onAnchorUpdated={onAnchorUpdated}
      />

      {/* Render placement indicator */}
      {renderPlacementIndicator()}

      {/* Render all placed furniture */}
      {placedFurniture.map((item) => renderFurniture(item))}

      {/* Crosshair for precise aiming */}
      {renderCrosshair()}

      {/* Status displays */}
      <ViroText
        text={statusText || "Status unavailable"}
        position={[0, 0.3, -0.7]}
        scale={[0.05, 0.05, 0.05]}
        style={{
          fontFamily: "Arial",
          fontSize: 10,
          color: "#FFFFFF",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.7)",
        }}
      />

      <ViroText
        text="📱 Point camera at floor → Tap to place → Drag to move → Pinch to scale → Twist to rotate"
        position={[0, 0.25, -0.7]}
        scale={[0.03, 0.03, 0.03]}
        style={{
          fontFamily: "Arial",
          fontSize: 8,
          color: "#FFFF00",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.7)",
        }}
      />

      <ViroText
        text={`🎯 ${debugInfo} | 📦 Items: ${placedFurniture.length}/15`}
        position={[0, 0.2, -0.7]}
        scale={[0.035, 0.035, 0.035]}
        style={{
          fontFamily: "Arial",
          fontSize: 8,
          color: placementValid ? "#00FF00" : "#FFAA00",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.7)",
        }}
      />

      <ViroText
        text={`🏠 Planes detected: ${detectedPlanes.length} | 🎨 Selected: ${
          selectedFurnitureId ? "Yes" : "None"
        }`}
        position={[0, 0.15, -0.7]}
        scale={[0.03, 0.03, 0.03]}
        style={{
          fontFamily: "Arial",
          fontSize: 6,
          color: "#00FFFF",
          textAlign: "center",
          backgroundColor: "rgba(0,0,0,0.7)",
        }}
      />

      {/* UI Controls */}
      {renderUI()}
      {renderMinimalUI()}
    </ViroARScene>
  );
};

export default FurnitureARScene;

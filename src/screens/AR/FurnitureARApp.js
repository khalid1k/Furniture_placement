import React, { useEffect } from "react";
import { View, PermissionsAndroid, Platform } from "react-native";
import { ViroARSceneNavigator } from "@reactvision/react-viro";
import FurnitureARScene from "../../components/FurnitureARScene";

const FurnitureARApp = () => {
  // Request permissions
  useEffect(() => {
    const requestPermissions = async () => {
      if (Platform.OS === "android") {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          console.warn("Camera permission denied");
        }
      }
    };
    requestPermissions();
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <ViroARSceneNavigator
        initialScene={{
          scene: FurnitureARScene,
        }}
      />
    </View>
  );
};

export default FurnitureARApp;

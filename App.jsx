// import {
//   ViroARScene,
//   ViroARSceneNavigator,
//   ViroText,
//   ViroTrackingReason,
//   ViroTrackingStateConstants,
// } from "@reactvision/react-viro";
// import React, { useState } from "react";
// import { StyleSheet } from "react-native";

// const HelloWorldSceneAR = () => {
//   const [text, setText] = useState("Initializing AR...");

//   function onInitialized(state: any, reason: ViroTrackingReason) {
//     console.log("onInitialized", state, reason);
//     if (state === ViroTrackingStateConstants.TRACKING_NORMAL) {
//       setText("Hello World!");
//     } else if (state === ViroTrackingStateConstants.TRACKING_UNAVAILABLE) {
//       // Handle loss of tracking
//     }
//   }

//   return (
//     <ViroARScene onTrackingUpdated={onInitialized}>
//       <ViroText
//         text={text}
//         scale={[0.5, 0.5, 0.5]}
//         position={[0, 0, -1]}
//         style={styles.helloWorldTextStyle}
//       />
//     </ViroARScene>
//   );
// };

// export default () => {
//   return (
//     <ViroARSceneNavigator
//       autofocus={true}
//       initialScene={{
//         scene: HelloWorldSceneAR,
//       }}
//       style={styles.f1}
//     />
//   );
// };

// var styles = StyleSheet.create({
//   f1: { flex: 1 },
//   helloWorldTextStyle: {
//     fontFamily: "Arial",
//     fontSize: 30,
//     color: "#ffffff",
//     textAlignVertical: "center",
//     textAlign: "center",
//   },
// });


// import React, {useRef, useState} from 'react';
// import { ViroARScene, ViroBox, ViroARSceneNavigator, ViroMaterials, ViroText, Viro360Image , ViroNode, ViroSphere , Viro3DObject, ViroFlexView, ViroImage,
//   ViroARImageMarker, ViroARTrackingTargets, ViroCamera, Viro360Video, ViroButton
// } from '@reactvision/react-viro';
// import FurnitureARScene from './src/components/FurnitureARScene';




// const MyARScene = () => {
  

// return (
//     <ViroARScene>
     

// {/* <ViroCamera position={[-1, 0, 0]} active={true} />
//    <ViroText text="Hello!" position={[-1, 0, -1]} /> */}


   
//     <FurnitureARScene/>

//     </ViroARScene>
//   );
// };



// export default function App() {
//   return <ViroARSceneNavigator initialScene={{ scene: MyARScene }} />;
// }


// import React from 'react';
// import { View, StyleSheet } from 'react-native';
// import { ViroARSceneNavigator } from '@reactvision/react-viro';

// // Import your AR scene
// import FurnitureARScene from './src/components/FurnitureARScene';

// // Register scenes (REQUIRED by Viro)
// const scenes = {
//   furniture: FurnitureARScene,
// };

// const App = () => {
//   return (
//     <View style={styles.container}>
//       <ViroARSceneNavigator
//         autofocus={true}
//         initialScene={{ scene: scenes.furniture }}
//         worldAlignment={"GravityAndHeading"}
//       />
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//   },
// });

// export default App;




import React from "react";
import FurnitureARApp from "./src/screens/AR/FurnitureARApp";
import TestARnc from "./src/screens/TestComponents/test";
import TestARApp from "./src/screens/TestComponents/TestARAPP";

export default function App() {
  return <FurnitureARApp />;
  // return <TestARApp/>
}


import { AppleMaps, CameraMoveEvent, GoogleMaps } from 'expo-maps';
import { Droplet } from 'lucide-react-native';
import { useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { CoarsePosition } from '@/src/lib/location';
import { border, colors, radius, sizes } from '@/src/theme';

type WaterPointPickerMapProps = {
  onChange: (position: CoarsePosition) => void;
  position?: CoarsePosition;
};

export function WaterPointPickerMap({
  onChange,
  position,
}: WaterPointPickerMapProps) {
  const startedWithPosition = useRef(Boolean(position));
  const ignoredInitialUnlocatedCamera = useRef(false);
  const cameraPosition = position
    ? {
        coordinates: { latitude: position.lat, longitude: position.lng },
        zoom: 17,
      }
    : undefined;

  const handleCameraMove = (event: CameraMoveEvent) => {
    if (!startedWithPosition.current && !ignoredInitialUnlocatedCamera.current) {
      ignoredInitialUnlocatedCamera.current = true;
      return;
    }
    const { latitude, longitude } = event.coordinates;
    if (typeof latitude === 'number' && typeof longitude === 'number') {
      onChange({ lat: latitude, lng: longitude });
    }
  };

  return (
    <View style={styles.frame}>
      {Platform.OS === 'ios' ? (
        <AppleMaps.View
          cameraPosition={cameraPosition}
          onCameraMove={handleCameraMove}
          properties={{
            elevation: AppleMaps.MapStyleElevation.FLAT,
            emphasis: 'MUTED' as AppleMaps.MapProperties['emphasis'],
            isMyLocationEnabled: true,
            isTrafficEnabled: false,
            mapType: AppleMaps.MapType.STANDARD,
            pointsOfInterest: { including: [] },
            selectionEnabled: false,
          }}
          style={styles.map}
          uiSettings={{
            compassEnabled: false,
            myLocationButtonEnabled: false,
            scaleBarEnabled: false,
            togglePitchEnabled: false,
          }}
        />
      ) : (
        <GoogleMaps.View
          cameraPosition={cameraPosition}
          onCameraMove={handleCameraMove}
          properties={{
            isBuildingEnabled: false,
            isIndoorEnabled: false,
            isMyLocationEnabled: true,
            isTrafficEnabled: false,
            mapType: GoogleMaps.MapType.NORMAL,
          }}
          style={styles.map}
          uiSettings={{
            compassEnabled: false,
            indoorLevelPickerEnabled: false,
            mapToolbarEnabled: false,
            myLocationButtonEnabled: false,
            rotationGesturesEnabled: false,
            scaleBarEnabled: false,
            scrollGesturesEnabled: true,
            tiltGesturesEnabled: false,
            zoomControlsEnabled: false,
            zoomGesturesEnabled: true,
          }}
        />
      )}
      <View pointerEvents="none" style={styles.pin}>
        <Droplet
          color={colors.waterInk}
          fill={colors.waterSurface}
          size={sizes.iconMd}
          strokeWidth={border.strong}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    height: 190,
    overflow: 'hidden',
  },
  map: { flex: 1 },
  pin: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 42,
    justifyContent: 'center',
    left: '50%',
    marginLeft: -21,
    marginTop: -21,
    position: 'absolute',
    top: '50%',
    width: 42,
  },
});

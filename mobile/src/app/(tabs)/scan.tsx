import { useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import {
  CloseIcon,
  FlashIcon,
  MinusIcon,
  PlusIcon,
  SparkleIcon,
  UploadPicIcon,
  UtensilsIcon,
} from '@/components/icons';
import { resetScanFlow, scanFlow, setScanFlow } from '@/lib/scan-flow';
import { canScanForFree, FREE_SCAN_LIMIT, incrementScansUsed } from '@/lib/scan-quota';

interface SampleFood {
  name: string;
  cuisine: string;
  imageUrl: string;
  detectedItems: string[];
  description: string;
}

const SAMPLE_FOODS: SampleFood[] = [
  {
    name: 'Paneer Tikka with Peppers',
    cuisine: 'Indian',
    imageUrl: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800&auto=format&fit=crop&q=80',
    detectedItems: ['Paneer', 'Bell peppers', 'Onions', 'Garam masala', 'Yogurt'],
    description: 'Fresh grilled cottage cheese with bell peppers and aromatic Indian spices.',
  },
  {
    name: 'Avocado Toast & Poached Egg',
    cuisine: 'Continental',
    imageUrl: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=800&auto=format&fit=crop&q=80',
    detectedItems: ['Sourdough bread', 'Ripe avocado', 'Eggs', 'Cherry tomatoes', 'Microgreens'],
    description: 'Crisp sourdough topped with smashed avocado, soft poached egg, and seasoning.',
  },
  {
    name: 'Grilled Lemon Herb Chicken',
    cuisine: 'Mediterranean',
    imageUrl: 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=800&auto=format&fit=crop&q=80',
    detectedItems: ['Chicken breast', 'Olive oil', 'Lemon', 'Garlic', 'Rosemary'],
    description: 'Tender chicken breast marinated in extra virgin olive oil, herbs, and lemon.',
  },
  {
    name: 'Tofu & Broccoli Stir-Fry',
    cuisine: 'Chinese',
    imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80',
    detectedItems: ['Firm tofu', 'Broccoli', 'Soy sauce', 'Ginger', 'Sesame oil'],
    description: 'Crispy pan-fried tofu with fresh broccoli and savoury sesame-ginger glaze.',
  },
  {
    name: 'Loaded Black Bean Tacos',
    cuisine: 'Mexican',
    imageUrl: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&auto=format&fit=crop&q=80',
    detectedItems: ['Corn tortillas', 'Black beans', 'Avocado', 'Salsa', 'Cilantro'],
    description: 'Warm corn tortillas with seasoned black beans, fresh pico de gallo, and guacamole.',
  },
  {
    name: 'Classic Penne Pomodoro',
    cuisine: 'Italian',
    imageUrl: 'https://images.unsplash.com/photo-1621996346565-e3d5d6281691?w=800&auto=format&fit=crop&q=80',
    detectedItems: ['Penne pasta', 'San Marzano tomatoes', 'Fresh basil', 'Garlic', 'Parmesan'],
    description: 'Al dente penne in a rich garlic-tomato basil reduction with shaved parmesan.',
  },
];

export default function ScanScreen() {
  const { scale } = useAppFrame();
  const router = useRouter();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [flashOn, setFlashOn] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [upsellVisible, setUpsellVisible] = useState(false);

  const granted = permission?.granted ?? false;
  const ZOOM_STEP = 0.1;

  // Zoom is a 0–1 fraction of the device's maximum zoom; 0 is not zoomed.
  function zoomBy(step: number) {
    setZoom((value) => Math.min(1, Math.max(0, Math.round((value + step) * 10) / 10)));
  }

  async function ensureScanCredit(): Promise<boolean> {
    if (await canScanForFree()) return true;
    setGalleryVisible(false);
    setUpsellVisible(true);
    return false;
  }

  async function capture() {
    if (capturing) return;
    if (!(await ensureScanCredit())) return;
    setCapturing(true);
    try {
      resetScanFlow();
      if (granted && cameraRef.current) {
        const photo = await cameraRef.current.takePictureAsync({
          base64: true,
          quality: 0.55,
          skipProcessing: true,
        });
        if (photo?.base64) {
          scanFlow.imageBase64 = photo.base64;
          scanFlow.imageUri = photo.uri;
        }
      }
      await incrementScansUsed();
      router.push('/scan-options');
    } catch {
      router.push('/scan-options');
    } finally {
      setCapturing(false);
    }
  }

  async function openPhotos() {
    if (!(await ensureScanCredit())) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.55,
        base64: true,
        allowsMultipleSelection: false,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset) return;
      resetScanFlow();
      setScanFlow({
        imageUri: asset.uri,
        ...(asset.base64 ? { imageBase64: asset.base64 } : {}),
      });
      await incrementScansUsed();
      router.push('/scan-options');
    } catch {
      // picker unavailable — fall back to the sample sheet
      setGalleryVisible(true);
    }
  }

  async function selectSampleFood(sample: SampleFood) {
    if (!(await ensureScanCredit())) return;
    resetScanFlow();
    setScanFlow({
      imageUri: sample.imageUrl,
      detectedItems: sample.detectedItems,
      detectedConfidence: 0.96,
      detectedReason: sample.description,
    });
    setGalleryVisible(false);
    await incrementScansUsed();
    router.push('/scan-options');
  }

  function pickWebImage() {
    if (Platform.OS !== 'web') return;
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            resetScanFlow();
            const base64 = result.split(',')[1];
            setScanFlow({
              imageUri: result,
              ...(base64 ? { imageBase64: base64 } : {}),
            });
            setGalleryVisible(false);
            incrementScansUsed().then(() => router.push('/scan-options'));
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
    } catch {
      // ignore
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar style={granted ? 'light' : 'dark'} />
      <View style={styles.cameraArea}>
        {granted ? (
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            facing="back"
            enableTorch={flashOn}
            zoom={zoom}
          />
        ) : (
          <View style={styles.permissionBody}>
            <UtensilsIcon size={54 * scale} color={NutriColors.primaryDeep} />
            <Text style={permissionTitle(scale)}>Camera access needed</Text>
            <Text style={permissionBody(scale)}>
              Allow camera access to scan your food and get instant recipes.
            </Text>
            <Pressable onPress={requestPermission} style={permissionButton(scale)}>
              <Text style={permissionButtonText(scale)}>Allow access</Text>
            </Pressable>
            <Pressable
              onPress={Platform.OS === 'web' ? () => setGalleryVisible(true) : openPhotos}
              style={permissionSecondary(scale)}>
              <Text style={permissionSecondaryText(scale)}>Upload from Photos instead</Text>
            </Pressable>
          </View>
        )}

        {granted ? (
          <>
            <LinearGradient
              colors={['rgba(39, 34, 30, 0.85)', 'transparent']}
              style={topFade(scale)}
            />
            <LinearGradient
              colors={['transparent', 'rgba(39, 34, 30, 0.95)']}
              style={bottomFade(scale)}
            />
          </>
        ) : null}

        <View style={controls(scale)} pointerEvents="box-none">
          <Pressable
            style={sideButton(scale)}
            onPress={Platform.OS === 'web' ? () => setGalleryVisible(true) : openPhotos}>
            <UploadPicIcon size={26 * scale} color="#FFFFFF" />
            <Text style={sideLabel(scale)}>Upload</Text>
          </Pressable>

          <Pressable
            onPress={capture}
            disabled={capturing}
            style={({ pressed }) => [shutterOuter(scale), pressed && { opacity: 0.8 }]}>
            <View style={shutterInner(scale, capturing)} />
          </Pressable>

          <Pressable style={sideButton(scale)} onPress={() => setFlashOn((value) => !value)}>
            <FlashIcon size={26 * scale} color={flashOn ? NutriColors.amber : '#F5F1E8'} filled={flashOn} />
            <Text style={sideLabel(scale)}>Flash</Text>
          </Pressable>
        </View>

        {granted ? (
          <View style={zoomPill(scale)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zoom in"
              disabled={zoom >= 1}
              onPress={() => zoomBy(ZOOM_STEP)}
              style={zoomButton(scale, zoom >= 1)}>
              <PlusIcon size={20 * scale} color="#F5F1E8" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zoom out"
              disabled={zoom <= 0}
              onPress={() => zoomBy(-ZOOM_STEP)}
              style={zoomButton(scale, zoom <= 0)}>
              <MinusIcon size={20 * scale} color="#F5F1E8" />
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Gallery & Sample Food Modal */}
      <Modal
        visible={galleryVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setGalleryVisible(false)}>
        <View style={modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setGalleryVisible(false)} />
          <View style={gallerySheet(scale)}>
            <View style={galleryHeader(scale)}>
              <View>
                <Text style={galleryTitle(scale)}>Choose Food Photo</Text>
                <Text style={gallerySubtitle(scale)}>Select a sample dish or upload your own</Text>
              </View>
              <Pressable onPress={() => setGalleryVisible(false)} style={galleryCloseBtn(scale)}>
                <CloseIcon size={20 * scale} color="#27221E" />
              </Pressable>
            </View>

            {Platform.OS === 'web' ? (
              <Pressable onPress={pickWebImage} style={uploadBox(scale)}>
                <UploadPicIcon size={24 * scale} color={NutriColors.primaryDeep} />
                <Text style={uploadBoxText(scale)}>Upload image from your device</Text>
              </Pressable>
            ) : null}

            <Text style={sampleSectionLabel(scale)}>Preset Food Samples</Text>
            <ScrollView
              style={sampleList(scale)}
              contentContainerStyle={{ paddingBottom: 24 * scale }}
              showsVerticalScrollIndicator={false}>
              {SAMPLE_FOODS.map((sample) => (
                <Pressable
                  key={sample.name}
                  onPress={() => selectSampleFood(sample)}
                  style={sampleCard(scale)}>
                  <Image source={{ uri: sample.imageUrl }} style={sampleImage(scale)} contentFit="cover" />
                  <View style={styles.sampleTextWrap}>
                    <Text style={sampleName(scale)} numberOfLines={1}>
                      {sample.name}
                    </Text>
                    <Text style={sampleDesc(scale)} numberOfLines={2}>
                      {sample.description}
                    </Text>
                    <View style={sampleCuisineChip(scale)}>
                      <SparkleIcon size={12 * scale} color="#C49B69" />
                      <Text style={sampleCuisineText(scale)}>{sample.cuisine} cuisine</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Free Scan Limit Upsell Modal */}
      <Modal
        visible={upsellVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUpsellVisible(false)}>
        <View style={modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setUpsellVisible(false)} />
          <View style={upsellSheet(scale)}>
            <View style={upsellIconWrap(scale)}>
              <UploadPicIcon size={30 * scale} color={NutriColors.primaryDeep} />
            </View>
            <Text style={upsellTitle(scale)}>Free scans used up</Text>
            <Text style={upsellBody(scale)}>
              You&apos;ve used all {FREE_SCAN_LIMIT} free scans. Upgrade to Premium for unlimited
              AI food scans, recipes and meal tracking.
            </Text>
            <Pressable
              onPress={() => {
                setUpsellVisible(false);
                router.push('/(tabs)/profile');
              }}
              style={upsellButton(scale)}>
              <LinearGradient
                colors={['#D6B28C', '#986B49']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={upsellButtonGradient(scale)}>
                <Text style={upsellButtonText(scale)}>View Premium</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => setUpsellVisible(false)} style={upsellSecondary(scale)}>
              <Text style={upsellSecondaryText(scale)}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const modalBackdrop: ViewStyle = {
  flex: 1,
  backgroundColor: 'rgba(39, 34, 30, 0.6)',
  justifyContent: 'flex-end',
};

const styles = {
  root: {
    flex: 1,
    backgroundColor: NutriColors.bg,
  } as ViewStyle,
  cameraArea: {
    flex: 1,
    overflow: 'hidden',
  } as ViewStyle,
  camera: {
    flex: 1,
  } as ViewStyle,
  permissionBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 40,
  } as ViewStyle,
  modalDismiss: {
    flex: 1,
  } as ViewStyle,
  sampleTextWrap: {
    flex: 1,
  } as ViewStyle,
};

const topFade = (scale: number): ViewStyle => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  height: 140 * scale,
});

const bottomFade = (scale: number): ViewStyle => ({
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  height: 330 * scale,
});

const controls = (scale: number): ViewStyle => ({
  position: 'absolute',
  bottom: 245 * scale,
  left: 0,
  right: 0,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-around',
});

const sideButton = (scale: number): ViewStyle => ({
  alignItems: 'center',
  gap: 7 * scale,
  width: 76 * scale,
  paddingVertical: 12 * scale,
  borderRadius: 16 * scale,
  backgroundColor: 'rgba(39, 34, 30, 0.65)',
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.14)',
});

const sideLabel = (scale: number): TextStyle => ({
  color: '#F7EBDD',
  fontSize: 12.5 * scale,
  fontWeight: '600',
});

const shutterOuter = (scale: number): ViewStyle => ({
  width: 84 * scale,
  height: 84 * scale,
  borderRadius: 42 * scale,
  borderWidth: 5 * scale,
  borderColor: '#F5F1E8',
  alignItems: 'center',
  justifyContent: 'center',
});

const shutterInner = (scale: number, capturing: boolean): ViewStyle => ({
  width: 62 * scale,
  height: 62 * scale,
  borderRadius: 31 * scale,
  backgroundColor: NutriColors.purple,
  opacity: capturing ? 0.5 : 1,
});

const zoomPill = (scale: number): ViewStyle => ({
  position: 'absolute',
  right: 16 * scale,
  bottom: 340 * scale,
  alignItems: 'center',
  gap: 8 * scale,
  paddingVertical: 8 * scale,
  paddingHorizontal: 6 * scale,
  borderRadius: 24 * scale,
  backgroundColor: 'rgba(39, 34, 30, 0.65)',
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.14)',
});

const zoomButton = (scale: number, disabled: boolean): ViewStyle => ({
  width: 44 * scale,
  height: 44 * scale,
  borderRadius: 22 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  opacity: disabled ? 0.35 : 1,
});

const permissionTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 22 * scale,
  fontWeight: '700',
});

const permissionBody = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14.5 * scale,
  textAlign: 'center',
  lineHeight: 21 * scale,
});

const permissionButton = (scale: number): ViewStyle => ({
  marginTop: 10 * scale,
  paddingHorizontal: 26 * scale,
  paddingVertical: 14 * scale,
  borderRadius: 16 * scale,
  backgroundColor: NutriColors.primary,
});

const permissionButtonText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '700',
});

const permissionSecondary = (scale: number): ViewStyle => ({
  marginTop: 6 * scale,
  paddingHorizontal: 20 * scale,
  paddingVertical: 10 * scale,
});

const permissionSecondaryText = (scale: number): TextStyle => ({
  color: '#986B49',
  fontSize: 14 * scale,
  fontWeight: '600',
});

const gallerySheet = (scale: number): ViewStyle => ({
  backgroundColor: '#F7EBDD',
  borderTopLeftRadius: 28 * scale,
  borderTopRightRadius: 28 * scale,
  paddingHorizontal: 22 * scale,
  paddingTop: 22 * scale,
  maxHeight: '78%',
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const galleryHeader = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 16 * scale,
});

const galleryTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 19 * scale,
  fontWeight: '700',
});

const gallerySubtitle = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13 * scale,
  marginTop: 2 * scale,
});

const galleryCloseBtn = (scale: number): ViewStyle => ({
  width: 36 * scale,
  height: 36 * scale,
  borderRadius: 12 * scale,
  backgroundColor: 'rgba(39, 34, 30, 0.07)',
  alignItems: 'center',
  justifyContent: 'center',
});

const uploadBox = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 10 * scale,
  paddingVertical: 14 * scale,
  borderRadius: 16 * scale,
  backgroundColor: 'rgba(201, 155, 112, 0.12)',
  borderWidth: 1,
  borderColor: 'rgba(201, 155, 112, 0.35)',
  marginBottom: 16 * scale,
});

const uploadBoxText = (scale: number): TextStyle => ({
  color: '#986B49',
  fontSize: 14 * scale,
  fontWeight: '600',
});

const sampleSectionLabel = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13 * scale,
  fontWeight: '600',
  marginBottom: 12 * scale,
});

const sampleList = (scale: number): ViewStyle => ({
  maxHeight: 380 * scale,
});

const sampleCard = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14 * scale,
  padding: 12 * scale,
  borderRadius: 16 * scale,
  backgroundColor: NutriColors.card,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
  marginBottom: 10 * scale,
});

const sampleImage = (scale: number): ImageStyle => ({
  width: 68 * scale,
  height: 68 * scale,
  borderRadius: 12 * scale,
  backgroundColor: 'rgba(39, 34, 30, 0.06)',
});

const sampleName = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '700',
});

const sampleDesc = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 12 * scale,
  lineHeight: 17 * scale,
  marginTop: 2 * scale,
});

const sampleCuisineChip = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 5 * scale,
  marginTop: 6 * scale,
});

const sampleCuisineText = (scale: number): TextStyle => ({
  color: '#986B49',
  fontSize: 11.5 * scale,
  fontWeight: '600',
});

const upsellSheet = (scale: number): ViewStyle => ({
  alignItems: 'center',
  backgroundColor: NutriColors.card,
  borderTopWidth: 1.3,
  borderLeftWidth: 1.3,
  borderRightWidth: 1.3,
  borderColor: 'rgba(201, 155, 112, 0.45)',
  borderTopLeftRadius: 26 * scale,
  borderTopRightRadius: 26 * scale,
  paddingHorizontal: 24 * scale,
  paddingTop: 26 * scale,
  paddingBottom: 36 * scale,
});

const upsellIconWrap = (scale: number): ViewStyle => ({
  width: 58 * scale,
  height: 58 * scale,
  borderRadius: 19 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(201, 155, 112, 0.16)',
});

const upsellTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 20 * scale,
  fontWeight: '700',
  marginTop: 14 * scale,
});

const upsellBody = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14 * scale,
  lineHeight: 21 * scale,
  textAlign: 'center',
  marginTop: 8 * scale,
});

const upsellButton = (scale: number): ViewStyle => ({
  alignSelf: 'stretch',
  height: 54 * scale,
  borderRadius: 16 * scale,
  marginTop: 22 * scale,
  overflow: 'hidden',
});

const upsellButtonGradient = (scale: number): ViewStyle => ({
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
});

const upsellButtonText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 16 * scale,
  fontWeight: '700',
});

const upsellSecondary = (scale: number): ViewStyle => ({
  marginTop: 12 * scale,
  paddingVertical: 8 * scale,
});

const upsellSecondaryText = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14.5 * scale,
  fontWeight: '600',
});

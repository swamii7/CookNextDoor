import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  DishInputCategory, getListChefDishesQueryKey, getListDishesQueryKey, useCompleteDishUpload, useCreateDish,
  useListChefDishes, useRequestDishUploadUrl, useUpdateDish, type DishInput, type DishPhotoUploadInputContentType,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { errorText, foodType, foodTypeLabels, type FoodType } from '@/lib/market';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Btn, Card, Chip, ErrorBox, Field, H, P } from '@/components/kit';
import { useChefId } from '@/context/ChefPortalContext';
import { dishPricing, isLegacyDish, LEGACY_INR_REFERENCE } from '@/lib/dishPricing';
import { inr } from '@/lib/market';

const ALLERGENS = ['Milk / dairy', 'Peanuts', 'Tree nuts', 'Gluten / wheat', 'Soy', 'Egg', 'Fish', 'Shellfish', 'Sesame', 'Mustard'];
const SPICE = [['None', 'No chilli'], ['Mild', 'Mild'], ['Medium', 'Medium'], ['Hot', 'Hot']] as const;
const CATEGORIES = Object.values(DishInputCategory);
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function DishEditor() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { chefId } = useChefId();
  const editId = Number(useLocalSearchParams<{ id?: string }>().id) || 0;
  const list = useListChefDishes(chefId, { query: { queryKey: getListChefDishesQueryKey(chefId), enabled: editId > 0 } });
  const existing = list.data?.find((d) => d.id === editId);
  const create = useCreateDish();
  const update = useUpdateDish();
  const reqUrl = useRequestDishUploadUrl();
  const complete = useCompleteDishUpload();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [priceSnapshot, setPriceSnapshot] = useState<{ price: number; currency: 'USD' | 'INR' }>();
  const [reprice, setReprice] = useState(false);
  const [priceConfirmed, setPriceConfirmed] = useState(false);
  const [cuisine, setCuisine] = useState('');
  const [category, setCategory] = useState<string>('Meals');
  const [spice, setSpice] = useState('None');
  const [qty, setQty] = useState('');
  const [portion, setPortion] = useState('');
  const [prep, setPrep] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [otherAllergens, setOtherAllergens] = useState('');
  const [ftype, setFtype] = useState<FoodType>('unspecified');
  const [labels, setLabels] = useState<string[]>([]);
  const [published, setPublished] = useState(false);
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const legacy = isLegacyDish(priceSnapshot ?? existing);

  const initFor = useRef(0);
  useEffect(() => {
    if (!existing || initFor.current === existing.id) return;
    initFor.current = existing.id;
    setPriceSnapshot({ price: existing.price, currency: existing.currency ?? 'USD' });
    setName(existing.name); setDescription(existing.description); setPrice(String(existing.price)); setCuisine(existing.cuisine);
    setCategory(existing.category ?? 'Meals'); setSpice(existing.spiceLevel || 'None'); setQty(String(existing.quantityAvailable));
    setPortion(existing.portionSize ?? ''); setPrep(existing.preparationMinutes != null ? String(existing.preparationMinutes) : '');
    setIngredients(existing.ingredients ?? ''); setAllergens(existing.allergens.filter((a) => ALLERGENS.includes(a)));
    setOtherAllergens(existing.allergens.filter((a) => !ALLERGENS.includes(a)).join(', '));
    setFtype(foodType(existing)); setLabels(existing.dietaryLabels); setPublished(existing.published); setImage(existing.image);
  }, [existing]);

  const pickPhoto = async (camera: boolean) => {
    setErr('');
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setErr(camera ? 'Camera permission is needed to take a photo.' : 'Photo library permission is needed.');
    const res = camera
      ? await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: true, aspect: [4, 3] })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [4, 3] });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    const contentType = (a.mimeType && TYPES.includes(a.mimeType) ? a.mimeType : 'image/jpeg') as DishPhotoUploadInputContentType;
    setUploading(true);
    try {
      const blob = await (await fetch(a.uri)).blob();
      const size = a.fileSize ?? blob.size;
      const { uploadURL, objectPath } = await reqUrl.mutateAsync({ data: { name: a.fileName ?? `dish.${contentType.split('/')[1]}`, size, contentType } });
      const put = await fetch(uploadURL, { method: 'PUT', headers: { 'Content-Type': contentType }, body: blob });
      if (!put.ok) throw new Error("The photo didn't reach storage.");
      const done = await complete.mutateAsync({ data: { objectPath } });
      if (!done.objectPath) throw new Error('Upload finished without a photo path.');
      setImage(done.objectPath);
    } catch (e) {
      setErr(errorText(e, 'Photo upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const save = () => {
    setErr('');
    const q = Number(qty); const pm = prep ? Number(prep) : null;
    let pricing: ReturnType<typeof dishPricing>;
    try { pricing = dishPricing(priceSnapshot ?? existing, price, reprice, priceConfirmed); }
    catch (e) { return setErr(errorText(e, 'Check the dish price.')); }
    if (!name.trim()) return setErr('Add a dish name.');
    if (!cuisine.trim()) return setErr('Add a cuisine, for example Maharashtrian.');
    if (!Number.isInteger(q) || q < 0) return setErr('Enter portions available as a whole number.');
    if (pm !== null && (!Number.isInteger(pm) || pm < 0)) return setErr('Preparation minutes must be a whole number.');
    const all = [...allergens, ...otherAllergens.split(',').map((x) => x.trim()).filter(Boolean)];
    const data: DishInput = {
      ...(existing ? { quantityTotal: existing.quantityTotal, availabilityText: existing.availabilityText, readyTime: existing.readyTime } : {}),
      chefId, name: name.trim(), description: description.trim(), ...pricing, cuisine: cuisine.trim(),
      category: category as DishInput['category'], spiceLevel: spice, quantityAvailable: q, portionSize: portion.trim() || null,
      preparationMinutes: pm, ingredients: ingredients.trim() || undefined, allergens: all,
      dietaryLabels: foodTypeLabels(ftype, labels), isVegan: ftype === 'veg' && !!existing?.isVegan,
      published, ...(image ? { image } : {}),
    };
    const done = () => { void qc.invalidateQueries({ queryKey: getListChefDishesQueryKey(chefId) }); void qc.invalidateQueries({ queryKey: getListDishesQueryKey() }); router.back(); };
    const fail = (e: unknown) => setErr(errorText(e, "Couldn't save the dish."));
    if (existing) update.mutate({ id: existing.id, data }, { onSuccess: done, onError: fail });
    else create.mutate({ data }, { onSuccess: done, onError: fail });
  };

  if (editId && list.isLoading) return <View style={{ flex: 1, backgroundColor: c.background, padding: 24 }}><ActivityIndicator color={c.primary} /></View>;
  if (editId && !list.isLoading && !existing) return <View style={{ flex: 1, backgroundColor: c.background, padding: 16 }}><ErrorBox message="This dish wasn't found in your menu." onRetry={() => void list.refetch()} /></View>;

  return (
    <KeyboardAwareScrollViewCompat style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <H size={22}>{existing ? 'Edit dish' : 'New dish'}</H>
      <View style={{ height: 12 }} />
      <Card>
        {image ? <Image source={{ uri: resolveAssetUrl(image) }} style={{ width: '100%', height: 180, borderRadius: 12, marginBottom: 10 }} contentFit="cover" />
          : <View style={{ height: 120, borderRadius: 12, backgroundColor: c.muted, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}><Feather name="camera" size={28} color={c.mutedForeground} /></View>}
        {uploading ? <P muted>Uploading photo...</P> : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label="Library" icon="image" variant="outline" onPress={() => void pickPhoto(false)} style={{ flex: 1 }} testID="button-pick-photo" />
            <Btn label="Camera" icon="camera" variant="outline" onPress={() => void pickPhoto(true)} style={{ flex: 1 }} />
          </View>
        )}
        <P muted size={12}>JPG, PNG or WEBP.</P>
      </Card>
      <Field label="Dish name" value={name} onChangeText={setName} maxLength={120} testID="input-dish-name" />
      <Field label="Description" value={description} onChangeText={setDescription} multiline maxLength={1000} />
      {legacy && existing ? <Card>
        <H size={16}>Legacy menu price</H>
        <P>Estimated equivalent: ≈ {inr((priceSnapshot?.price ?? existing.price) * LEGACY_INR_REFERENCE.rate)}</P>
        <P muted size={12}>Reference dated {LEGACY_INR_REFERENCE.date}. This is an estimate, not a saved rupee price. Ordinary edits keep the original price and currency unchanged.</P>
        <Btn label={reprice ? 'Keep original price' : 'Set a new rupee price'} variant="outline" onPress={() => { setReprice(v => !v); setPrice(''); setPriceConfirmed(false); }} />
        {reprice ? <P muted>Choose your final menu price below. This changes future menu pricing only, not historical orders or balances.</P> : null}
      </Card> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {!legacy || reprice ? <View style={{ flex: 1 }}><Field label="Price (INR)" value={price} onChangeText={(v) => { setPrice(v); setPriceConfirmed(false); }} keyboardType="decimal-pad" testID="input-dish-price" /></View> : null}
        <View style={{ flex: 1 }}><Field label="Portions available" value={qty} onChangeText={setQty} keyboardType="number-pad" testID="input-dish-qty" /></View>
      </View>
      {legacy && reprice ? <Card>
        <P bold>Review final price: {price.trim() && Number.isFinite(Number(price)) ? inr(Number(price)) : 'Enter a price above'}</P>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}><P>I confirm this replaces the legacy menu price with the rupee amount shown.</P></View>
          <Switch value={priceConfirmed} onValueChange={setPriceConfirmed} accessibilityLabel="Confirm reviewed rupee price" testID="confirm-dish-reprice" />
        </View>
      </Card> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Portion size" value={portion} onChangeText={setPortion} placeholder="2 rotis + 1 bowl" /></View>
        <View style={{ flex: 1 }}><Field label="Preparation (min)" value={prep} onChangeText={setPrep} keyboardType="number-pad" /></View>
      </View>
      <Field label="Cuisine" value={cuisine} onChangeText={setCuisine} placeholder="Maharashtrian" />
      <Label text="Category" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {CATEGORIES.map((x) => <Chip key={x} label={x} active={category === x} onPress={() => setCategory(x)} />)}
      </ScrollView>
      <Label text="Food type" />
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        {(['veg', 'non-veg', 'unspecified'] as const).map((x) => <Chip key={x} label={x === 'veg' ? 'Veg' : x === 'non-veg' ? 'Non-veg' : 'Not set'} active={ftype === x} onPress={() => setFtype(x)} />)}
      </View>
      <Label text="Spice" />
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        {SPICE.map(([v, l]) => <Chip key={v} label={l} active={spice === v} onPress={() => setSpice(v)} />)}
      </View>
      <Label text="Allergens" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        {ALLERGENS.map((a) => <Chip key={a} label={a} active={allergens.includes(a)} onPress={() => setAllergens((x) => (x.includes(a) ? x.filter((y) => y !== a) : [...x, a]))} />)}
      </View>
      <Field label="Other allergens (comma separated)" value={otherAllergens} onChangeText={setOtherAllergens} />
      <Field label="Ingredients" value={ingredients} onChangeText={setIngredients} multiline />
      <Pressable onPress={() => setPublished((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
        <View><P bold>Show on menu</P><P muted size={12}>Hidden dishes stay as drafts.</P></View>
        <Switch value={published} onValueChange={setPublished} trackColor={{ true: c.heading, false: c.border }} />
      </Pressable>
      {err ? <ErrorBox message={err} /> : null}
      <Btn label={existing ? 'Save changes' : 'Create dish'} onPress={save} loading={create.isPending || update.isPending} disabled={uploading} testID="button-save-dish" />
    </KeyboardAwareScrollViewCompat>
  );
}

function Label({ text }: { text: string }) {
  const c = useColors();
  return <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: c.foreground, marginBottom: 6 }}>{text}</Text>;
}

import { ArrowDown, ArrowUp, Download, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import {
  getAdminSession,
  signInAdmin,
  signOutAdmin,
  subscribeAdminAuth,
  type AdminSession,
} from '../lib/adminAuth';
import {
  exportArchiveCsv,
  exportLookbookCsv,
  exportProductsCsv,
} from '../lib/csvExport';
import { readImageFileAsDataUrl, validateVideoFile } from '../lib/imageUpload';
import { formatNaira } from '../lib/money';
import { supabaseConfigError } from '../lib/supabase';
import type {
  Audience,
  Condition,
  LookbookEntry,
  Pin,
  Product,
  ProductCategory,
  ProductStatus,
  StudioVideo,
} from '../types';

const CONDITION_OPTIONS: Condition[] = ['Mint', 'Gently Worn', 'Distressed'];
const AUDIENCE_OPTIONS: Audience[] = ['Guys', 'Babes'];
const CATEGORY_OPTIONS: ProductCategory[] = [
  'Outerwear',
  'Tops',
  'Pants / Bottoms',
  'Accessories',
];
const STATUS_OPTIONS: ProductStatus[] = ['Available', 'Reserved', 'Sold'];

export function AdminPage() {
  const {
    products,
    looks,
    studioVideos,
    studioVideosSetupIssue,
    loading: storeLoading,
    error: storeError,
    refresh,
    addProduct,
    updateProduct,
    deleteProduct,
    toggleProductHomepage,
    addLook,
    updateLook,
    deleteLook,
    addStudioVideo,
    updateStudioVideo,
    toggleStudioVideoActive,
    reorderStudioVideos,
    deleteStudioVideo,
  } = useStore();

  // Supabase Auth + co-founder admin session state
  const [session, setSession] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginPending, setLoginPending] = useState(false);

  // Catalog / lookbook action feedback
  const [actionError, setActionError] = useState('');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  // Product form state (supports Add & Edit)
  const productFileRef = useRef<HTMLInputElement>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productImageUrl, setProductImageUrl] = useState('');
  const [productImageName, setProductImageName] = useState('');
  const [productName, setProductName] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productPriceDigits, setProductPriceDigits] = useState('');
  const [productCondition, setProductCondition] = useState<Condition>('Mint');
  const [productAudience, setProductAudience] = useState<Audience>('Guys');
  const [productCategory, setProductCategory] =
    useState<ProductCategory>('Outerwear');
  const [productStatus, setProductStatus] =
    useState<ProductStatus>('Available');
  const [productFeaturedOnHome, setProductFeaturedOnHome] = useState(true);
  const [productMeasurements, setProductMeasurements] = useState('');
  const [productDetailsText, setProductDetailsText] = useState('');
  const [productFabricCare, setProductFabricCare] = useState('');
  const [productSaving, setProductSaving] = useState(false);
  const [productError, setProductError] = useState('');
  const [savedProductSlug, setSavedProductSlug] = useState('');
  const [savedProductName, setSavedProductName] = useState('');
  const [savedProductVerb, setSavedProductVerb] = useState<'Saved' | 'Updated'>(
    'Saved',
  );

  // Lookbook form state + visual pin coordinates (supports Add & Edit)
  const lookFileRef = useRef<HTMLInputElement>(null);
  const lookCanvasRef = useRef<HTMLDivElement>(null);
  const [editingLookId, setEditingLookId] = useState<string | null>(null);
  const [lookImageFile, setLookImageFile] = useState<File | null>(null);
  const [lookImageUrl, setLookImageUrl] = useState('');
  const [lookImageName, setLookImageName] = useState('');
  const [lookTitle, setLookTitle] = useState('');
  const [taggedProductIds, setTaggedProductIds] = useState<string[]>([]);
  const [lookPins, setLookPins] = useState<Pin[]>([]);
  const [pendingCoords, setPendingCoords] = useState<{
    xPercent: number;
    yPercent: number;
  } | null>(null);
  const [pendingPinProductId, setPendingPinProductId] = useState('');
  const [lookSaving, setLookSaving] = useState(false);
  const [lookError, setLookError] = useState('');
  const [savedLookTitle, setSavedLookTitle] = useState('');
  const [savedLookVerb, setSavedLookVerb] = useState<'Saved' | 'Updated'>(
    'Saved',
  );

  // Studio carousel video form state (supports Add & Edit)
  const videoFileRef = useRef<HTMLInputElement>(null);
  const videoObjectUrlRef = useRef<string | null>(null);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFileName, setVideoFileName] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoCaption, setVideoCaption] = useState('');
  const [videoSortOrderInput, setVideoSortOrderInput] = useState('');
  const [videoIsActive, setVideoIsActive] = useState(true);
  const [videoSaving, setVideoSaving] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [videoManageError, setVideoManageError] = useState('');
  const [recheckingVideoSetup, setRecheckingVideoSetup] = useState(false);
  const [savedVideoTitle, setSavedVideoTitle] = useState('');
  const [savedVideoVerb, setSavedVideoVerb] = useState<'Saved' | 'Updated'>(
    'Saved',
  );

  useEffect(() => {
    return () => {
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
        videoObjectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    getAdminSession()
      .then((currentSession) => {
        if (active) setSession(currentSession);
      })
      .catch((err) => {
        if (active) {
          setLoginError(
            err instanceof Error
              ? err.message
              : 'Could not verify existing admin session.',
          );
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const unsubscribe = subscribeAdminAuth((nextSession) => {
      if (active) {
        setSession(nextSession);
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const parsedPrice = productPriceDigits
    ? Number.parseInt(productPriceDigits, 10)
    : 0;
  const hasValidPrice = Number.isFinite(parsedPrice) && parsedPrice > 0;
  const formattedPriceValue = hasValidPrice
    ? parsedPrice.toLocaleString('en-NG')
    : '';

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginPending(true);
    try {
      const nextSession = await signInAdmin(loginEmail, loginPassword);
      setSession(nextSession);
      setLoginPassword('');
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Unable to sign in.',
      );
    } finally {
      setLoginPending(false);
    }
  };

  const handleSignOut = async () => {
    setActionError('');
    try {
      await signOutAdmin();
      setSession(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to sign out.',
      );
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6 sm:py-20">
        <div className="border border-line bg-surface p-6 sm:p-8 text-left space-y-4">
          <div className="h-7 w-48 bg-surface-alt" />
          <div className="h-4 w-full bg-surface-alt" />
          <div className="h-11 w-full bg-surface-alt" />
          <div className="h-11 w-full bg-surface-alt" />
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6 sm:py-20">
        <div className="border border-line bg-surface p-6 sm:p-8 text-left">
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-normal leading-[1.15] text-ink">
            Studio Admin Sign In
          </h1>
          <p className="mt-3 text-xs leading-[1.5] text-muted">
            Sign in with your studio Supabase email account or co-founder{' '}
            <span className="text-ink">admin</span> credentials to manage
            garments, uploads, and lookbook tags.
          </p>

          {supabaseConfigError && (
            <p
              role="status"
              className="mt-5 border border-line bg-surface-alt px-3.5 py-3 text-xs leading-[1.5] text-ink"
            >
              {supabaseConfigError} Co-founder <span className="font-medium">admin</span> login remains available for previewing Studio Admin.
            </p>
          )}

          <form onSubmit={handleLoginSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="admin-login-email"
                className="block text-xs font-medium text-ink"
              >
                Studio email or username
              </label>
              <input
                id="admin-login-email"
                type="text"
                autoComplete="username"
                disabled={loginPending}
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="studio@homeboys.ng or admin"
                className="mt-2 min-h-11 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-50"
              />
            </div>

            <div>
              <label
                htmlFor="admin-login-password"
                className="block text-xs font-medium text-ink"
              >
                Password
              </label>
              <input
                id="admin-login-password"
                type="password"
                autoComplete="current-password"
                disabled={loginPending}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-2 min-h-11 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-50"
              />
            </div>

            {loginError && (
              <p
                role="alert"
                className="border border-line bg-surface-alt px-3.5 py-2.5 text-xs text-ink"
              >
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginPending}
              className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 disabled:opacity-50 cursor-pointer"
            >
              {loginPending ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleProductFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProductError('');
    try {
      const previewUrl = await readImageFileAsDataUrl(file);
      setProductImageFile(file);
      setProductImageUrl(previewUrl);
      setProductImageName(file.name);
    } catch (err) {
      setProductImageFile(null);
      if (productFileRef.current) productFileRef.current.value = '';
      setProductError(
        err instanceof Error ? err.message : 'Unable to load product image.',
      );
    }
  };

  const handlePriceChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/[^\d]/g, '');
    setProductPriceDigits(digitsOnly);
  };

  const handleLookFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLookError('');
    try {
      const previewUrl = await readImageFileAsDataUrl(file);
      setLookImageFile(file);
      setLookImageUrl(previewUrl);
      setLookImageName(file.name);
      setPendingCoords(null);
      if (!editingLookId) {
        setLookPins([]);
      }
    } catch (err) {
      setLookImageFile(null);
      if (lookFileRef.current) lookFileRef.current.value = '';
      setLookError(
        err instanceof Error ? err.message : 'Unable to load lookbook photo.',
      );
    }
  };

  const handleLookCanvasClick = (e: MouseEvent<HTMLDivElement>) => {
    const canvas = lookCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const xPercent = Math.max(6, Math.min(94, Math.round(rawX)));
    const yPercent = Math.max(6, Math.min(94, Math.round(rawY)));

    setPendingCoords({ xPercent, yPercent });
    if (!pendingPinProductId && products.length > 0) {
      const firstUnpinned =
        products.find((p) => !lookPins.some((pin) => pin.productId === p.id)) ??
        products[0];
      setPendingPinProductId(firstUnpinned.id);
    }
  };

  const handleAttachPin = () => {
    if (!pendingCoords || !pendingPinProductId) return;
    const nextPin: Pin = {
      productId: pendingPinProductId,
      xPercent: pendingCoords.xPercent,
      yPercent: pendingCoords.yPercent,
    };
    setLookPins((prev) => [...prev, nextPin]);
    setTaggedProductIds((prev) =>
      prev.includes(pendingPinProductId) ? prev : [...prev, pendingPinProductId],
    );
    setPendingCoords(null);
  };

  const handleRemovePin = (indexToRemove: number) => {
    setLookPins((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProductImageFile(null);
    setProductImageUrl('');
    setProductImageName('');
    setProductName('');
    setProductDescription('');
    setProductPriceDigits('');
    setProductCondition('Mint');
    setProductAudience('Guys');
    setProductCategory('Outerwear');
    setProductStatus('Available');
    setProductFeaturedOnHome(true);
    setProductMeasurements('');
    setProductDetailsText('');
    setProductFabricCare('');
    if (productFileRef.current) productFileRef.current.value = '';
  };

  const handleStartEditProduct = (item: Product) => {
    setEditingProductId(item.id);
    setProductImageFile(null);
    setProductImageUrl(item.imageUrl);
    setProductImageName('');
    setProductName(item.name);
    setProductDescription(item.description);
    setProductPriceDigits(String(item.priceNaira));
    setProductCondition(item.condition);
    setProductAudience(item.audience);
    setProductCategory(item.category);
    setProductStatus(item.status);
    setProductFeaturedOnHome(Boolean(item.featuredOnHome));
    setProductMeasurements(item.measurements ?? '');
    setProductDetailsText((item.details ?? []).join('\n'));
    const combinedFabricCare =
      item.fabricCare?.trim() ||
      [
        item.fabric ? `Fabric: ${item.fabric}` : '',
        item.care ? `Care: ${item.care}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    setProductFabricCare(combinedFabricCare);
    setProductError('');
    setSavedProductSlug('');
    setSavedProductName('');
    if (productFileRef.current) productFileRef.current.value = '';
    const heading = document.getElementById('admin-product-heading');
    heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProductError('');
    setSavedProductSlug('');
    setSavedProductName('');

    if (!productImageFile && !productImageUrl) {
      setProductError('Upload a garment photo first.');
      return;
    }
    if (!productName.trim()) {
      setProductError('Enter a product name.');
      return;
    }
    if (!productDescription.trim()) {
      setProductError('Enter a short product description.');
      return;
    }
    if (!hasValidPrice) {
      setProductError('Enter a valid whole Naira price.');
      return;
    }

    const parsedDetails = productDetailsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const payload = {
      name: productName,
      description: productDescription,
      priceNaira: parsedPrice,
      condition: productCondition,
      audience: productAudience,
      category: productCategory,
      status: productStatus,
      imageUrl: productImageFile ? '' : productImageUrl,
      imageFile: productImageFile,
      featuredOnHome: productFeaturedOnHome,
      measurements: productMeasurements.trim() || undefined,
      details: parsedDetails.length > 0 ? parsedDetails : undefined,
      fabricCare: productFabricCare.trim() || undefined,
      fabric: undefined,
      care: undefined,
    };

    setProductSaving(true);
    try {
      const saved = editingProductId
        ? await updateProduct(editingProductId, payload)
        : await addProduct(payload);

      setSavedProductVerb(editingProductId ? 'Updated' : 'Saved');
      setSavedProductSlug(saved.slug);
      setSavedProductName(saved.name);
      resetProductForm();
    } catch (err) {
      setProductError(
        err instanceof Error ? err.message : 'Could not save product.',
      );
    } finally {
      setProductSaving(false);
    }
  };

  const toggleTaggedProduct = (productId: string) => {
    setTaggedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const resetLookForm = () => {
    setEditingLookId(null);
    setLookImageFile(null);
    setLookImageUrl('');
    setLookImageName('');
    setLookTitle('');
    setTaggedProductIds([]);
    setLookPins([]);
    setPendingCoords(null);
    setPendingPinProductId('');
    if (lookFileRef.current) lookFileRef.current.value = '';
  };

  const handleStartEditLook = (look: LookbookEntry) => {
    setEditingLookId(look.id);
    setLookImageFile(null);
    setLookImageUrl(look.lookImageUrl);
    setLookImageName('');
    setLookTitle(look.title);
    setTaggedProductIds([...look.taggedProductIds]);
    setLookPins((look.pins ?? []).map((pin) => ({ ...pin })));
    setPendingCoords(null);
    setPendingPinProductId('');
    setLookError('');
    setSavedLookTitle('');
    if (lookFileRef.current) lookFileRef.current.value = '';
    const heading = document.getElementById('admin-lookbook-heading');
    heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLookSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLookError('');
    setSavedLookTitle('');

    if (!lookImageFile && !lookImageUrl) {
      setLookError('Upload a model / look photo first.');
      return;
    }
    if (!lookTitle.trim()) {
      setLookError('Enter a look title.');
      return;
    }
    if (taggedProductIds.length === 0 && lookPins.length === 0) {
      setLookError('Tag at least one garment worn in this look.');
      return;
    }

    const payload = {
      title: lookTitle,
      lookImageUrl: lookImageFile ? '' : lookImageUrl,
      lookImageFile,
      taggedProductIds,
      pins: lookPins,
    };

    setLookSaving(true);
    try {
      const saved = editingLookId
        ? await updateLook(editingLookId, payload)
        : await addLook(payload);

      setSavedLookVerb(editingLookId ? 'Updated' : 'Saved');
      setSavedLookTitle(saved.title);
      resetLookForm();
    } catch (err) {
      setLookError(
        err instanceof Error ? err.message : 'Could not save lookbook entry.',
      );
    } finally {
      setLookSaving(false);
    }
  };

  const productsById = products.reduce<Record<string, Product>>(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {},
  );

  const handleToggleHomepage = async (productId: string) => {
    setActionError('');
    setBusyItemId(productId);
    try {
      await toggleProductHomepage(productId);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Could not update homepage placement.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setActionError('');
    setBusyItemId(productId);
    try {
      await deleteProduct(productId);
      if (editingProductId === productId) {
        resetProductForm();
      }
      setTaggedProductIds((prev) => prev.filter((id) => id !== productId));
      setLookPins((prev) => prev.filter((pin) => pin.productId !== productId));
      setPendingPinProductId((prev) => (prev === productId ? '' : prev));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not delete product.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDeleteLook = async (lookId: string) => {
    setActionError('');
    setBusyItemId(lookId);
    try {
      await deleteLook(lookId);
      if (editingLookId === lookId) {
        resetLookForm();
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not delete lookbook entry.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const revokeVideoPreviewUrl = () => {
    if (videoObjectUrlRef.current) {
      URL.revokeObjectURL(videoObjectUrlRef.current);
      videoObjectUrlRef.current = null;
    }
  };

  const resetVideoForm = () => {
    revokeVideoPreviewUrl();
    setEditingVideoId(null);
    setVideoFile(null);
    setVideoUrl('');
    setVideoFileName('');
    setVideoTitle('');
    setVideoCaption('');
    setVideoSortOrderInput('');
    setVideoIsActive(true);
    if (videoFileRef.current) videoFileRef.current.value = '';
  };

  const handleVideoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoError('');
    try {
      validateVideoFile(file);
      revokeVideoPreviewUrl();
      const previewUrl = URL.createObjectURL(file);
      videoObjectUrlRef.current = previewUrl;
      setVideoFile(file);
      setVideoUrl(previewUrl);
      setVideoFileName(file.name);
    } catch (err) {
      setVideoFile(null);
      if (videoFileRef.current) videoFileRef.current.value = '';
      setVideoError(
        err instanceof Error ? err.message : 'Unable to load studio video.',
      );
    }
  };

  const handleStartEditVideo = (video: StudioVideo) => {
    revokeVideoPreviewUrl();
    setEditingVideoId(video.id);
    setVideoFile(null);
    setVideoUrl(video.videoUrl);
    setVideoFileName('');
    setVideoTitle(video.title);
    setVideoCaption(video.caption ?? '');
    setVideoSortOrderInput(String(video.sortOrder));
    setVideoIsActive(video.isActive);
    setVideoError('');
    setSavedVideoTitle('');
    if (videoFileRef.current) videoFileRef.current.value = '';
    const heading = document.getElementById('admin-video-heading');
    heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleVideoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setVideoError('');
    setSavedVideoTitle('');

    if (!videoFile && !videoUrl) {
      setVideoError('Upload a studio video file first.');
      return;
    }
    if (!videoTitle.trim()) {
      setVideoError('Enter a video title.');
      return;
    }

    const parsedOrder = videoSortOrderInput.trim()
      ? Number.parseInt(videoSortOrderInput.trim(), 10)
      : undefined;
    if (
      parsedOrder !== undefined &&
      (!Number.isFinite(parsedOrder) || parsedOrder < 1)
    ) {
      setVideoError('Sort order must be a whole number starting from 1.');
      return;
    }

    const payload = {
      title: videoTitle,
      caption: videoCaption.trim() || undefined,
      videoUrl: videoFile ? '' : videoUrl,
      videoFile,
      sortOrder: parsedOrder,
      isActive: videoIsActive,
    };

    setVideoSaving(true);
    try {
      const saved = editingVideoId
        ? await updateStudioVideo(editingVideoId, payload)
        : await addStudioVideo(payload);

      setSavedVideoVerb(editingVideoId ? 'Updated' : 'Saved');
      setSavedVideoTitle(saved.title);
      resetVideoForm();
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Could not save studio video.',
      );
    } finally {
      setVideoSaving(false);
    }
  };

  const handleRecheckVideoSetup = async () => {
    setRecheckingVideoSetup(true);
    setVideoError('');
    setVideoManageError('');
    try {
      await refresh();
    } finally {
      setRecheckingVideoSetup(false);
    }
  };

  const handleToggleVideoActive = async (videoId: string) => {
    setVideoManageError('');
    setActionError('');
    setBusyItemId(videoId);
    try {
      await toggleStudioVideoActive(videoId);
    } catch (err) {
      setVideoManageError(
        err instanceof Error
          ? err.message
          : 'Could not update video visibility.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleMoveVideo = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= studioVideos.length) return;
    const reordered = [...studioVideos];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setVideoManageError('');
    setActionError('');
    setBusyItemId(moved.id);
    try {
      await reorderStudioVideos(reordered.map((v) => v.id));
    } catch (err) {
      setVideoManageError(
        err instanceof Error
          ? err.message
          : 'Could not reorder studio videos.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    setVideoManageError('');
    setActionError('');
    setBusyItemId(videoId);
    try {
      await deleteStudioVideo(videoId);
      if (editingVideoId === videoId) {
        resetVideoForm();
      }
    } catch (err) {
      setVideoManageError(
        err instanceof Error ? err.message : 'Could not delete studio video.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <header className="flex flex-col gap-4 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl text-left">
          <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-normal leading-[1.15] text-ink">
            Studio Admin
          </h1>
          <p className="mt-3 text-sm font-normal leading-[1.5] text-muted text-left">
            {session.isLocalCofounder
              ? 'Signed in with co-founder admin credentials. Note: live Supabase database and storage writes require an authenticated Supabase studio email session.'
              : `Signed in as ${session.email}. Changes upload to storage and update the live storefront immediately.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="tabular-nums">
            {products.length} products · {looks.length} looks ·{' '}
            {studioVideos.length}{' '}
            {studioVideos.length === 1 ? 'video' : 'videos'}
          </span>
          <button
            type="button"
            disabled={products.length === 0 && looks.length === 0}
            onClick={() => exportArchiveCsv(products, looks, productsById)}
            className="inline-flex min-h-11 items-center gap-2 border border-line bg-surface px-3.5 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 disabled:opacity-40 cursor-pointer"
          >
            <Download
              className="h-3.5 w-3.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex min-h-11 items-center border border-line bg-surface px-3.5 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>

      {(storeError || actionError) && (
        <p
          role="alert"
          className="mt-6 border border-line bg-surface-alt px-4 py-3 text-xs leading-[1.5] text-ink text-left"
        >
          {actionError || storeError}
        </p>
      )}

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-14">
        {/* 1. Product form (Add & Edit) */}
        <section aria-labelledby="admin-product-heading" className="text-left">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2
                id="admin-product-heading"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-normal leading-[1.15] text-ink"
              >
                {editingProductId ? 'Edit product' : 'Add product'}
              </h2>
              <p className="mt-2 text-xs text-muted">
                {editingProductId
                  ? 'Update garment information or optional fit, detail, and care notes.'
                  : 'New garments upload to media storage and save directly to the live catalog.'}
              </p>
            </div>
            {editingProductId && (
              <button
                type="button"
                onClick={resetProductForm}
                className="inline-flex min-h-11 shrink-0 items-center border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleProductSubmit} className="mt-6 space-y-5">
            {/* Image upload + instant preview */}
            <div>
              <label
                htmlFor="admin-product-image"
                className="block text-xs font-medium text-ink"
              >
                Garment photo
              </label>

              <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="aspect-[3/4] w-36 shrink-0 overflow-hidden bg-surface-alt border border-line">
                  {productImageUrl ? (
                    <img
                      src={productImageUrl}
                      alt="Product preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-3 text-center text-[11px] text-muted">
                      Photo preview
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2.5">
                  <input
                    ref={productFileRef}
                    id="admin-product-image"
                    type="file"
                    accept="image/*"
                    onChange={handleProductFileChange}
                    className="block w-full text-xs text-muted file:mr-3 file:min-h-11 file:border file:border-line file:bg-surface file:px-4 file:py-2 file:font-mono file:text-xs file:text-ink file:cursor-pointer hover:file:bg-surface-alt"
                  />
                  {productImageName ? (
                    <p className="text-xs text-muted break-all">
                      Selected: {productImageName}
                    </p>
                  ) : editingProductId && productImageUrl ? (
                    <p className="text-xs text-muted">
                      Using current saved photo unless you select a new file.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Name */}
            <div>
              <label
                htmlFor="admin-product-name"
                className="block text-xs font-medium text-ink"
              >
                Product name
              </label>
              <input
                id="admin-product-name"
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Vintage Washed Work Jacket"
                className="mt-2 min-h-11 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="admin-product-description"
                className="block text-xs font-medium text-ink"
              >
                Description
              </label>
              <textarea
                id="admin-product-description"
                rows={3}
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                placeholder="One-of-one garment details, silhouette, and wear notes."
                className="mt-2 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>

            {/* Price & Status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-product-price"
                  className="block text-xs font-medium text-ink"
                >
                  Price (Naira)
                </label>
                <div className="mt-2 flex min-h-11 items-stretch border border-line bg-surface focus-within:border-ink">
                  <span
                    aria-hidden="true"
                    className="flex items-center border-r border-line bg-surface-alt px-3 text-sm text-muted select-none"
                  >
                    ₦
                  </span>
                  <input
                    id="admin-product-price"
                    type="text"
                    inputMode="numeric"
                    value={formattedPriceValue}
                    onChange={handlePriceChange}
                    placeholder="25,000"
                    className="w-full min-w-0 bg-surface px-3.5 py-2 text-sm tabular-nums text-ink focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-product-status"
                  className="block text-xs font-medium text-ink"
                >
                  Status
                </label>
                <select
                  id="admin-product-status"
                  value={productStatus}
                  onChange={(e) =>
                    setProductStatus(e.target.value as ProductStatus)
                  }
                  className="mt-2 min-h-11 w-full rounded-none border border-line bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-ink focus:outline-none"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Condition, Audience, Category */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="admin-product-condition"
                  className="block text-xs font-medium text-ink"
                >
                  Condition
                </label>
                <select
                  id="admin-product-condition"
                  value={productCondition}
                  onChange={(e) =>
                    setProductCondition(e.target.value as Condition)
                  }
                  className="mt-2 min-h-11 w-full rounded-none border border-line bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-ink focus:outline-none"
                >
                  {CONDITION_OPTIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-product-audience"
                  className="block text-xs font-medium text-ink"
                >
                  Audience
                </label>
                <select
                  id="admin-product-audience"
                  value={productAudience}
                  onChange={(e) =>
                    setProductAudience(e.target.value as Audience)
                  }
                  className="mt-2 min-h-11 w-full rounded-none border border-line bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-ink focus:outline-none"
                >
                  {AUDIENCE_OPTIONS.map((aud) => (
                    <option key={aud} value={aud}>
                      {aud}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-product-category"
                  className="block text-xs font-medium text-ink"
                >
                  Category
                </label>
                <select
                  id="admin-product-category"
                  value={productCategory}
                  onChange={(e) =>
                    setProductCategory(e.target.value as ProductCategory)
                  }
                  className="mt-2 min-h-11 w-full rounded-none border border-line bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-ink focus:outline-none"
                >
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional product detail sections */}
            <div className="space-y-4 border-t border-line pt-5">
              <p className="text-xs font-medium text-ink">
                Optional product notes
              </p>

              <div>
                <label
                  htmlFor="admin-product-measurements"
                  className="block text-xs font-normal text-ink"
                >
                  Fit &amp; measurements (optional)
                </label>
                <textarea
                  id="admin-product-measurements"
                  rows={2}
                  value={productMeasurements}
                  onChange={(e) => setProductMeasurements(e.target.value)}
                  placeholder="Chest 60cm, Length 72cm — relaxed boxy fit"
                  className="mt-2 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-product-details"
                  className="block text-xs font-normal text-ink"
                >
                  Details (optional)
                </label>
                <textarea
                  id="admin-product-details"
                  rows={3}
                  value={productDetailsText}
                  onChange={(e) => setProductDetailsText(e.target.value)}
                  placeholder="One detail per line (e.g. Copper-tone rivets, single-needle stitching)"
                  className="mt-2 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-product-fabric-care"
                  className="block text-xs font-normal text-ink"
                >
                  Fabric &amp; care (optional)
                </label>
                <textarea
                  id="admin-product-fabric-care"
                  rows={2}
                  value={productFabricCare}
                  onChange={(e) => setProductFabricCare(e.target.value)}
                  placeholder="100% heavyweight cotton twill. Cold hand wash, line dry."
                  className="mt-2 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            {/* Feature on homepage toggle */}
            <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-line bg-surface px-3.5 py-2.5 text-xs text-ink">
              <input
                type="checkbox"
                checked={productFeaturedOnHome}
                onChange={(e) => setProductFeaturedOnHome(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-ink cursor-pointer"
              />
              <span>Feature on homepage (New arrivals)</span>
            </label>

            {productError && (
              <p
                role="alert"
                className="text-xs text-ink bg-surface-alt border border-line px-3.5 py-2.5"
              >
                {productError}
              </p>
            )}

            {savedProductSlug && (
              <div className="animate-panel-enter border border-line bg-surface-alt px-4 py-3 text-xs text-ink flex flex-wrap items-center justify-between gap-3">
                <span>
                  {savedProductVerb} &ldquo;{savedProductName}&rdquo; in store.
                </span>
                <div className="flex items-center gap-4">
                  <Link
                    to={`/product/${savedProductSlug}`}
                    className="underline underline-offset-4 hover:opacity-75"
                  >
                    View piece
                  </Link>
                  <Link
                    to="/collection"
                    className="underline underline-offset-4 hover:opacity-75"
                  >
                    View catalog
                  </Link>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={productSaving}
              className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 disabled:opacity-50 cursor-pointer"
            >
              {productSaving
                ? editingProductId
                  ? 'Updating product...'
                  : 'Saving product...'
                : editingProductId
                  ? 'Update product'
                  : 'Save product'}
            </button>
          </form>
        </section>

        {/* 2. Lookbook form (Add & Edit) with interactive visual pin tagging */}
        <section aria-labelledby="admin-lookbook-heading" className="text-left">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2
                id="admin-lookbook-heading"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-normal leading-[1.15] text-ink"
              >
                {editingLookId ? 'Edit lookbook entry' : 'Add lookbook entry'}
              </h2>
              <p className="mt-2 text-xs text-muted">
                {editingLookId
                  ? 'Update look title, tagged garments, or tap the photo to adjust pins.'
                  : 'Upload a model photo, tap anywhere on it to place garment pins, and save to Shop the look.'}
              </p>
            </div>
            {editingLookId && (
              <button
                type="button"
                onClick={resetLookForm}
                className="inline-flex min-h-11 shrink-0 items-center border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleLookSubmit} className="mt-6 space-y-5">
            {/* Model / look photo upload + interactive pin canvas */}
            <div>
              <label
                htmlFor="admin-look-image"
                className="block text-xs font-medium text-ink"
              >
                Look photo
              </label>

              <div className="mt-2 space-y-3">
                <input
                  ref={lookFileRef}
                  id="admin-look-image"
                  type="file"
                  accept="image/*"
                  onChange={handleLookFileChange}
                  className="block w-full text-xs text-muted file:mr-3 file:min-h-11 file:border file:border-line file:bg-surface file:px-4 file:py-2 file:font-mono file:text-xs file:text-ink file:cursor-pointer hover:file:bg-surface-alt"
                />
                {lookImageName ? (
                  <p className="text-xs text-muted break-all">
                    Selected: {lookImageName}
                  </p>
                ) : editingLookId && lookImageUrl ? (
                  <p className="text-xs text-muted">
                    Using current saved photo unless you select a new file.
                  </p>
                ) : null}

                {lookImageUrl ? (
                  <div className="space-y-3">
                    <p className="text-xs text-muted">
                      Tap or click on the model photo to place an interactive
                      garment pin.
                    </p>
                    <div
                      ref={lookCanvasRef}
                      onClick={handleLookCanvasClick}
                      className="relative aspect-[3/4] w-full max-w-sm overflow-hidden border border-line bg-surface-alt cursor-crosshair select-none"
                    >
                      <img
                        src={lookImageUrl}
                        alt="Interactive lookbook pin canvas"
                        className="h-full w-full object-cover pointer-events-none"
                      />

                      {lookPins.map((pin, idx) => {
                        const tagged = productsById[pin.productId];
                        return (
                          <button
                            key={`${pin.productId}-${idx}`}
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              handleRemovePin(idx);
                            }}
                            title={
                              tagged
                                ? `${tagged.name} — click to remove pin`
                                : 'Remove pin'
                            }
                            aria-label={`Remove pin ${idx + 1}${
                              tagged ? `: ${tagged.name}` : ''
                            }`}
                            style={{
                              left: `${pin.xPercent}%`,
                              top: `${pin.yPercent}%`,
                            }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center bg-ink text-[11px] font-medium text-surface shadow-layered cursor-pointer"
                          >
                            {idx + 1}
                          </button>
                        );
                      })}

                      {pendingCoords && (
                        <div
                          aria-hidden="true"
                          style={{
                            left: `${pendingCoords.xPercent}%`,
                            top: `${pendingCoords.yPercent}%`,
                          }}
                          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center border-2 border-ink bg-surface text-xs font-medium text-ink shadow-layered"
                        >
                          +
                        </div>
                      )}
                    </div>

                    {pendingCoords && (
                      <div className="border border-line bg-surface-alt p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink">
                            Link pin ({pendingCoords.xPercent}%,{' '}
                            {pendingCoords.yPercent}%) to garment
                          </span>
                          <button
                            type="button"
                            onClick={() => setPendingCoords(null)}
                            aria-label="Cancel pin placement"
                            className="inline-flex h-8 w-8 items-center justify-center text-muted hover:text-ink cursor-pointer"
                          >
                            <X className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <select
                            aria-label="Select garment for pin"
                            value={pendingPinProductId}
                            onChange={(e) =>
                              setPendingPinProductId(e.target.value)
                            }
                            className="min-h-11 flex-1 rounded-none border border-line bg-surface px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
                          >
                            {products.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({formatNaira(item.priceNaira)})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleAttachPin}
                            className="inline-flex min-h-11 shrink-0 items-center justify-center bg-ink px-4 py-2 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
                          >
                            Place pin
                          </button>
                        </div>
                      </div>
                    )}

                    {lookPins.length > 0 && (
                      <ul
                        aria-label="Placed image pins"
                        className="border border-line divide-y divide-line bg-surface"
                      >
                        {lookPins.map((pin, idx) => {
                          const tagged = productsById[pin.productId];
                          return (
                            <li
                              key={`${pin.productId}-${idx}`}
                              className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                            >
                              <span className="min-w-0 text-ink">
                                <span className="font-medium tabular-nums">
                                  #{idx + 1}
                                </span>{' '}
                                {tagged ? tagged.name : pin.productId}{' '}
                                <span className="text-muted tabular-nums">
                                  ({pin.xPercent}%, {pin.yPercent}%)
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemovePin(idx)}
                                className="inline-flex min-h-9 shrink-0 items-center px-2 text-xs text-muted underline underline-offset-4 hover:text-ink cursor-pointer"
                              >
                                Remove
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ) : (
                  <div className="aspect-[3/4] w-36 overflow-hidden border border-line bg-surface-alt flex items-center justify-center p-3 text-center text-[11px] text-muted">
                    Look preview
                  </div>
                )}
              </div>
            </div>

            {/* Look title */}
            <div>
              <label
                htmlFor="admin-look-title"
                className="block text-xs font-medium text-ink"
              >
                Look title
              </label>
              <input
                id="admin-look-title"
                type="text"
                value={lookTitle}
                onChange={(e) => setLookTitle(e.target.value)}
                placeholder="Yaba Courtyard"
                className="mt-2 min-h-11 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>

            {/* Select / tag existing products */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="block text-xs font-medium text-ink">
                  Garments worn in this look
                </span>
                <span className="text-xs tabular-nums text-muted">
                  {taggedProductIds.length} selected
                </span>
              </div>

              {products.length === 0 ? (
                <p className="mt-2 border border-line bg-surface-alt px-3.5 py-3 text-xs text-muted">
                  Add at least one garment first to tag it in a look.
                </p>
              ) : (
                <div className="mt-2 max-h-72 overflow-y-auto border border-line divide-y divide-line bg-surface">
                  {products.map((item) => {
                    const checked = taggedProductIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2 transition-colors duration-150 ${
                          checked ? 'bg-surface-alt' : 'hover:bg-surface-alt/60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTaggedProduct(item.id)}
                          className="h-4 w-4 shrink-0 accent-ink cursor-pointer"
                        />
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-11 w-8 shrink-0 bg-surface-alt object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-normal text-ink">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-muted">
                            {item.audience} · {item.category}
                          </p>
                        </div>
                        <span className="text-xs tabular-nums text-ink shrink-0">
                          {formatNaira(item.priceNaira)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {lookError && (
              <p
                role="alert"
                className="text-xs text-ink bg-surface-alt border border-line px-3.5 py-2.5"
              >
                {lookError}
              </p>
            )}

            {savedLookTitle && (
              <div className="animate-panel-enter border border-line bg-surface-alt px-4 py-3 text-xs text-ink flex flex-wrap items-center justify-between gap-3">
                <span>
                  {savedLookVerb} &ldquo;{savedLookTitle}&rdquo; in lookbook.
                </span>
                <Link
                  to="/"
                  className="underline underline-offset-4 hover:opacity-75"
                >
                  View on homepage
                </Link>
              </div>
            )}

            <button
              type="submit"
              disabled={lookSaving}
              className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 disabled:opacity-50 cursor-pointer"
            >
              {lookSaving
                ? editingLookId
                  ? 'Updating look...'
                  : 'Saving look...'
                : editingLookId
                  ? 'Update lookbook entry'
                  : 'Save lookbook entry'}
            </button>
          </form>
        </section>
      </div>

      {/* Manage catalog & lookbook entries */}
      <div className="mt-14 grid grid-cols-1 gap-12 border-t border-line pt-12 lg:grid-cols-2 lg:gap-14">
        <section aria-labelledby="manage-catalog-heading" className="text-left">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2
                id="manage-catalog-heading"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-normal leading-[1.15] text-ink"
              >
                Manage catalog
              </h2>
              <p className="mt-1.5 text-xs text-muted">
                Edit details, toggle homepage New arrivals, export CSV, or
                delete items.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs tabular-nums text-muted">
                {products.length}
              </span>
              <button
                type="button"
                disabled={products.length === 0}
                onClick={() => exportProductsCsv(products)}
                className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 disabled:opacity-40 cursor-pointer"
              >
                <Download
                  className="h-3.5 w-3.5"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {storeLoading ? (
            <p className="py-8 text-xs text-muted">Loading catalog...</p>
          ) : products.length === 0 ? (
            <p className="py-8 text-xs text-muted">
              No garments currently in the catalog.
            </p>
          ) : (
            <ul className="divide-y divide-line border-b border-line">
              {products.map((item) => {
                const isFeatured = Boolean(item.featuredOnHome);
                const isEditing = editingProductId === item.id;
                const isBusy = busyItemId === item.id;
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-14 w-11 shrink-0 bg-surface-alt object-cover"
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/product/${item.slug}`}
                          className="block truncate text-sm font-normal text-ink hover:opacity-70"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted">
                          {item.audience} · {item.category} · {item.condition} ·{' '}
                          {item.status}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-ink">
                          {formatNaira(item.priceNaira)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartEditProduct(item)}
                        className={`inline-flex min-h-11 items-center border px-3 py-2 text-xs transition-opacity duration-150 hover:opacity-80 disabled:opacity-50 cursor-pointer ${
                          isEditing
                            ? 'border-ink bg-surface-alt text-ink'
                            : 'border-line bg-surface text-ink'
                        }`}
                      >
                        {isEditing ? 'Editing' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleHomepage(item.id)}
                        aria-pressed={isFeatured}
                        className={`inline-flex min-h-11 items-center border px-3 py-2 text-xs transition-opacity duration-150 hover:opacity-80 disabled:opacity-50 cursor-pointer ${
                          isFeatured
                            ? 'border-ink bg-ink text-surface'
                            : 'border-line bg-surface text-ink'
                        }`}
                      >
                        {isFeatured ? 'On homepage' : 'Off homepage'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteProduct(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="inline-flex min-h-11 items-center border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-70 disabled:opacity-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="manage-lookbook-heading"
          className="text-left"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2
                id="manage-lookbook-heading"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-normal leading-[1.15] text-ink"
              >
                Manage lookbook
              </h2>
              <p className="mt-1.5 text-xs text-muted">
                Export lookbook CSV or remove individual slides from Shop the
                look.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs tabular-nums text-muted">
                {looks.length}
              </span>
              <button
                type="button"
                disabled={looks.length === 0}
                onClick={() => exportLookbookCsv(looks, productsById)}
                className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 disabled:opacity-40 cursor-pointer"
              >
                <Download
                  className="h-3.5 w-3.5"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {storeLoading ? (
            <p className="py-8 text-xs text-muted">Loading lookbook...</p>
          ) : looks.length === 0 ? (
            <p className="py-8 text-xs text-muted">
              No lookbook entries currently published.
            </p>
          ) : (
            <ul className="divide-y divide-line border-b border-line">
              {looks.map((look) => {
                const isEditing = editingLookId === look.id;
                const isBusy = busyItemId === look.id;
                return (
                  <li
                    key={look.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={look.lookImageUrl}
                        alt={look.title}
                        className="h-14 w-11 shrink-0 bg-surface-alt object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-normal text-ink">
                          {look.title}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-muted">
                          {look.taggedProductIds.length}{' '}
                          {look.taggedProductIds.length === 1
                            ? 'garment'
                            : 'garments'}{' '}
                          · {(look.pins ?? []).length}{' '}
                          {(look.pins ?? []).length === 1 ? 'pin' : 'pins'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartEditLook(look)}
                        className={`inline-flex min-h-11 items-center border px-3 py-2 text-xs transition-opacity duration-150 hover:opacity-80 disabled:opacity-50 cursor-pointer ${
                          isEditing
                            ? 'border-ink bg-surface-alt text-ink'
                            : 'border-line bg-surface text-ink'
                        }`}
                      >
                        {isEditing ? 'Editing' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteLook(look.id)}
                        aria-label={`Delete ${look.title}`}
                        className="inline-flex min-h-11 shrink-0 items-center border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-70 disabled:opacity-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Studio carousel videos (Upload / Edit & Manage) */}
      <div className="mt-14 grid grid-cols-1 gap-12 border-t border-line pt-12 lg:grid-cols-2 lg:gap-14">
        <section aria-labelledby="admin-video-heading" className="text-left">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2
                id="admin-video-heading"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-normal leading-[1.15] text-ink"
              >
                {editingVideoId ? 'Edit studio video' : 'Add studio video'}
              </h2>
              <p className="mt-2 text-xs text-muted">
                {editingVideoId
                  ? 'Update title, caption, display order, or replace the looping reel video.'
                  : 'Upload an MP4, WebM, or MOV reel to homeboys-media/videos/ for the homepage video carousel.'}
              </p>
            </div>
            {editingVideoId && (
              <button
                type="button"
                onClick={resetVideoForm}
                className="inline-flex min-h-11 shrink-0 items-center border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          {studioVideosSetupIssue && (
            <div
              role="status"
              className="mt-5 flex flex-col gap-3 border border-line bg-surface-alt px-3.5 py-3 text-xs leading-[1.5] text-ink sm:flex-row sm:items-center sm:justify-between"
            >
              <span>{studioVideosSetupIssue}</span>
              <button
                type="button"
                disabled={recheckingVideoSetup}
                onClick={() => void handleRecheckVideoSetup()}
                className="inline-flex min-h-9 shrink-0 items-center border border-line bg-surface px-3 py-1.5 text-xs text-ink transition-opacity duration-150 hover:opacity-75 disabled:opacity-50 cursor-pointer"
              >
                {recheckingVideoSetup ? 'Checking...' : 'Re-check'}
              </button>
            </div>
          )}

          <form onSubmit={handleVideoSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="admin-studio-video-file"
                className="block text-xs font-medium text-ink"
              >
                Studio video file
              </label>

              <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="aspect-[4/5] w-36 shrink-0 overflow-hidden border border-line bg-surface-alt">
                  {videoUrl ? (
                    <video
                      src={videoUrl}
                      autoPlay
                      muted
                      loop
                      playsInline
                      controls
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-3 text-center text-[11px] text-muted">
                      Video preview
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2.5">
                  <input
                    ref={videoFileRef}
                    id="admin-studio-video-file"
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                    onChange={handleVideoFileChange}
                    className="block w-full text-xs text-muted file:mr-3 file:min-h-11 file:border file:border-line file:bg-surface file:px-4 file:py-2 file:font-mono file:text-xs file:text-ink file:cursor-pointer hover:file:bg-surface-alt"
                  />
                  {videoFileName ? (
                    <p className="text-xs text-muted break-all">
                      Selected: {videoFileName}
                    </p>
                  ) : editingVideoId && videoUrl ? (
                    <p className="text-xs text-muted">
                      Using current saved video unless you select a new file.
                    </p>
                  ) : (
                    <p className="text-xs text-muted">
                      MP4, WebM, or MOV up to 50 MB. Plays muted &amp; looping on
                      the homepage.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-video-title"
                className="block text-xs font-medium text-ink"
              >
                Video title
              </label>
              <input
                id="admin-video-title"
                type="text"
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="Lagos Studio Reel 01"
                className="mt-2 min-h-11 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-video-caption"
                  className="block text-xs font-medium text-ink"
                >
                  Caption (optional)
                </label>
                <input
                  id="admin-video-caption"
                  type="text"
                  value={videoCaption}
                  onChange={(e) => setVideoCaption(e.target.value)}
                  placeholder="One-of-one archive in motion."
                  className="mt-2 min-h-11 w-full border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-video-order"
                  className="block text-xs font-medium text-ink"
                >
                  Order
                </label>
                <input
                  id="admin-video-order"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={videoSortOrderInput}
                  onChange={(e) => setVideoSortOrderInput(e.target.value)}
                  placeholder={String(studioVideos.length + 1)}
                  className="mt-2 min-h-11 w-full border border-line bg-surface px-3.5 py-2 text-sm tabular-nums text-ink focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-line bg-surface px-3.5 py-2.5 text-xs text-ink">
              <input
                type="checkbox"
                checked={videoIsActive}
                onChange={(e) => setVideoIsActive(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-ink cursor-pointer"
              />
              <span>Active in homepage video carousel</span>
            </label>

            {videoError && (
              <p
                role="alert"
                className="text-xs text-ink bg-surface-alt border border-line px-3.5 py-2.5"
              >
                {videoError}
              </p>
            )}

            {savedVideoTitle && (
              <div className="animate-panel-enter border border-line bg-surface-alt px-4 py-3 text-xs text-ink flex flex-wrap items-center justify-between gap-3">
                <span>
                  {savedVideoVerb} &ldquo;{savedVideoTitle}&rdquo; in studio
                  carousel.
                </span>
                <Link
                  to="/"
                  className="underline underline-offset-4 hover:opacity-75"
                >
                  View on homepage
                </Link>
              </div>
            )}

            <button
              type="submit"
              disabled={videoSaving}
              className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 disabled:opacity-50 cursor-pointer"
            >
              {videoSaving
                ? editingVideoId
                  ? 'Updating video...'
                  : 'Uploading video...'
                : editingVideoId
                  ? 'Update studio video'
                  : 'Save studio video'}
            </button>
          </form>
        </section>

        <section
          aria-labelledby="manage-videos-heading"
          className="text-left"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2
                id="manage-videos-heading"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-normal leading-[1.15] text-ink"
              >
                Manage studio videos
              </h2>
              <p className="mt-1.5 text-xs text-muted">
                Reorder carousel slides, toggle active status, replace video
                files, or remove clips.
              </p>
            </div>
            <span className="text-xs tabular-nums text-muted">
              {studioVideos.length}
            </span>
          </div>

          {videoManageError && (
            <p
              role="alert"
              className="mt-4 text-xs leading-[1.5] text-ink bg-surface-alt border border-line px-3.5 py-2.5"
            >
              {videoManageError}
            </p>
          )}

          {storeLoading ? (
            <p className="py-8 text-xs text-muted">Loading studio videos...</p>
          ) : studioVideos.length === 0 ? (
            <p className="py-8 text-xs text-muted">
              No studio videos currently configured.
            </p>
          ) : (
            <ul className="divide-y divide-line border-b border-line">
              {studioVideos.map((video, index) => {
                const isEditing = editingVideoId === video.id;
                const isBusy = busyItemId === video.id;
                const isSeedFallback = Boolean(video.isSeedFallback);

                return (
                  <li
                    key={video.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <video
                        src={video.videoUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-14 w-11 shrink-0 bg-surface-alt object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-normal text-ink">
                          {String(index + 1).padStart(2, '0')} · {video.title}
                        </p>
                        {video.caption && (
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {video.caption}
                          </p>
                        )}
                        <p className="mt-0.5 text-xs text-muted">
                          {video.isActive ? 'Active' : 'Hidden'}
                          {isSeedFallback ? ' · Sample seed' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isSeedFallback && studioVideos.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy || index === 0}
                            onClick={() => void handleMoveVideo(index, -1)}
                            aria-label={`Move ${video.title} earlier`}
                            className="inline-flex h-11 w-11 items-center justify-center border border-line bg-surface text-ink transition-opacity duration-150 hover:opacity-75 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            disabled={
                              isBusy || index === studioVideos.length - 1
                            }
                            onClick={() => void handleMoveVideo(index, 1)}
                            aria-label={`Move ${video.title} later`}
                            className="inline-flex h-11 w-11 items-center justify-center border border-line bg-surface text-ink transition-opacity duration-150 hover:opacity-75 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown
                              className="h-3.5 w-3.5"
                              strokeWidth={1.5}
                            />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartEditVideo(video)}
                        className={`inline-flex min-h-11 items-center border px-3 py-2 text-xs transition-opacity duration-150 hover:opacity-80 disabled:opacity-50 cursor-pointer ${
                          isEditing
                            ? 'border-ink bg-surface-alt text-ink'
                            : 'border-line bg-surface text-ink'
                        }`}
                      >
                        {isEditing ? 'Editing' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleVideoActive(video.id)}
                        aria-pressed={video.isActive}
                        className={`inline-flex min-h-11 items-center border px-3 py-2 text-xs transition-opacity duration-150 hover:opacity-80 disabled:opacity-50 cursor-pointer ${
                          video.isActive
                            ? 'border-ink bg-ink text-surface'
                            : 'border-line bg-surface text-ink'
                        }`}
                      >
                        {video.isActive ? 'Active' : 'Hidden'}
                      </button>
                      {!isSeedFallback && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteVideo(video.id)}
                          aria-label={`Delete ${video.title}`}
                          className="inline-flex min-h-11 shrink-0 items-center border border-line bg-surface px-3 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-70 disabled:opacity-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

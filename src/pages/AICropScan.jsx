import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
    Scan,
    AlertTriangle,
    CheckCircle2,
    FileText,
    RefreshCcw,
    Leaf,
    Droplets,
    Sprout,
    ShoppingBag,
    ShieldCheck,
    Info
} from 'lucide-react';
import { diseases } from '../data/mockDB';
import { toast } from 'react-toastify';
import { useLanguage } from '../context/LanguageContext';

const BASE_URL = import.meta.env.BASE_URL || '/';
const LEAF_VALIDATOR_MODEL_URL = `${BASE_URL}models/leaf-validator/model.json`;
const LEAF_VALIDATOR_THRESHOLD = 0.5;
const MODEL_URL = `${BASE_URL}models/plant-disease/model.json`;
const LABELS_URL = `${BASE_URL}models/plant-disease/class_names.txt`;
const EXPECTED_NUM_CLASSES = 38;
const INPUT_SIZE = 224;
const MIN_CONFIDENCE = 0.85;
const MIN_MARGIN = 0.25;
const MIN_GREEN_RATIO = 0.20;
const GREEN_CHECK_SIZE = 64;
const REJECTED_MESSAGE = 'Cannot analyse this photo. No reliable prediction available. Please upload a clear photo of a single plant leaf filling the frame.';

const SCAN_STEPS = [
    'Preparing image tensor...',
    'Resizing image to 224×224 RGB...',
    'Validating plant leaf (binary model)...',
    'Running PlantVillage GraphModel...',
    'Reading 38 class probabilities...',
    'Finalizing result...'
];

const PULSE_SPOTS = [
    { startLeft: '24%', endLeft: '36%', startTop: '28%', endTop: '44%' },
    { startLeft: '58%', endLeft: '48%', startTop: '24%', endTop: '38%' },
    { startLeft: '34%', endLeft: '52%', startTop: '56%', endTop: '42%' },
    { startLeft: '64%', endLeft: '54%', startTop: '62%', endTop: '50%' },
    { startLeft: '42%', endLeft: '30%', startTop: '40%', endTop: '60%' }
];

// Only map mockDB guidance when the exact PlantVillage class matches the disease.
const findDiseaseByName = (prefix) => diseases.find((d) => d.name.startsWith(prefix)) || null;
const EXACT_DISEASE_GUIDANCE = {
    Potato___Late_blight: findDiseaseByName('Potato Late Blight'),
    Tomato___Tomato_Yellow_Leaf_Curl_Virus: findDiseaseByName('Tomato Leaf Curl'),
    'Corn_(maize)___Common_rust_': findDiseaseByName('Corn Common Rust')
};

const parsePlantVillageLabel = (rawLabel) => {
    const [rawCrop = '', rawCondition = ''] = String(rawLabel || '').split('___');
    const crop = rawCrop.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    const isHealthy = rawCondition.trim().toLowerCase() === 'healthy';
    const condition = isHealthy
        ? 'Healthy'
        : rawCondition.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    const displayName = crop && condition
        ? `${crop} — ${condition}`
        : String(rawLabel || '').replace(/_/g, ' ').trim();

    return { rawLabel, crop, condition, displayName, isHealthy };
};

// Module-scope singleton caches so each model loads once across remounts.
let cachedLeafValidatorPromise = null;
let cachedBundlePromise = null;

const loadLeafValidatorBundle = () => {
    if (!cachedLeafValidatorPromise) {
        cachedLeafValidatorPromise = (async () => {
            const tf = await import('@tensorflow/tfjs');
            const model = await tf.loadGraphModel(LEAF_VALIDATOR_MODEL_URL);

            const outputShape = model.outputs?.[0]?.shape;
            const outputDim = Array.isArray(outputShape) ? outputShape[outputShape.length - 1] : null;
            if (outputDim !== null && outputDim !== 1) {
                throw new Error(
                    `Leaf validator output dimension (${outputDim}) does not match expected binary output (1)`
                );
            }

            // Warm up once and immediately dispose tensors so the first validation is faster.
            const warmupInput = tf.zeros([1, INPUT_SIZE, INPUT_SIZE, 3], 'float32');
            let warmupOutput = null;
            try {
                warmupOutput = model.predict(warmupInput);
                if (Array.isArray(warmupOutput)) {
                    warmupOutput.forEach((tensor) => tensor?.dispose?.());
                } else {
                    warmupOutput?.dispose?.();
                }
            } finally {
                warmupInput.dispose();
            }

            return { tf, model };
        })().catch((error) => {
            // Reset cache on failure so a subsequent attempt can retry cleanly.
            cachedLeafValidatorPromise = null;
            throw error;
        });
    }

    return cachedLeafValidatorPromise;
};

const loadPlantDiseaseBundle = () => {
    if (!cachedBundlePromise) {
        cachedBundlePromise = (async () => {
            const tf = await import('@tensorflow/tfjs');
            const [model, labelsResponse] = await Promise.all([
                tf.loadGraphModel(MODEL_URL),
                fetch(LABELS_URL)
            ]);

            if (!labelsResponse.ok) {
                throw new Error(`Failed to load class_names.txt (${labelsResponse.status})`);
            }

            const labelsText = await labelsResponse.text();
            const labels = labelsText
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);

            const uniqueLabels = new Set(labels);
            if (labels.length !== EXPECTED_NUM_CLASSES || uniqueLabels.size !== EXPECTED_NUM_CLASSES) {
                throw new Error(
                    `Expected ${EXPECTED_NUM_CLASSES} unique class labels, got ${labels.length} (${uniqueLabels.size} unique)`
                );
            }

            const outputShape = model.outputs?.[0]?.shape;
            const outputDim = Array.isArray(outputShape) ? outputShape[outputShape.length - 1] : null;
            if (outputDim !== null && outputDim !== labels.length) {
                throw new Error(
                    `Model output dimension (${outputDim}) does not match label count (${labels.length})`
                );
            }

            // Warm up once and immediately dispose tensors so the first scan is faster.
            const warmupInput = tf.zeros([1, INPUT_SIZE, INPUT_SIZE, 3], 'float32');
            let warmupOutput = null;
            try {
                warmupOutput = model.predict(warmupInput);
                if (Array.isArray(warmupOutput)) {
                    warmupOutput.forEach((tensor) => tensor?.dispose?.());
                } else {
                    warmupOutput?.dispose?.();
                }
            } finally {
                warmupInput.dispose();
            }

            return { tf, model, labels };
        })().catch((error) => {
            // Reset cache on failure so a subsequent attempt can retry cleanly.
            cachedBundlePromise = null;
            throw error;
        });
    }

    return cachedBundlePromise;
};

// Heuristic only (not definitive leaf detection): checks proportion of green pixels on a 64x64 canvas.
const estimateGreenPixelRatio = (imgElement) => {
    try {
        if (!imgElement || !imgElement.complete || imgElement.naturalWidth === 0) {
            return null;
        }
        const canvas = document.createElement('canvas');
        canvas.width = GREEN_CHECK_SIZE;
        canvas.height = GREEN_CHECK_SIZE;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;

        ctx.drawImage(imgElement, 0, 0, GREEN_CHECK_SIZE, GREEN_CHECK_SIZE);
        const { data } = ctx.getImageData(0, 0, GREEN_CHECK_SIZE, GREEN_CHECK_SIZE);
        const totalPixels = GREEN_CHECK_SIZE * GREEN_CHECK_SIZE;
        let greenPixels = 0;

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            if (g > r * 1.05 && g > b * 1.05 && g > 40) {
                greenPixels += 1;
            }
        }

        return greenPixels / totalPixels;
    } catch {
        return null;
    }
};

const runLeafValidation = async (validatorBundle, imgElement) => {
    const { tf, model } = validatorBundle;

    if (!imgElement || !imgElement.complete || imgElement.naturalWidth === 0) {
        throw new Error('Image is not ready for validation.');
    }

    // Keep raw float32 values in [0, 255]; preprocessing is built into the GraphModel.
    const inputTensor = tf.tidy(() =>
        tf.browser
            .fromPixels(imgElement, 3)
            .resizeBilinear([INPUT_SIZE, INPUT_SIZE])
            .toFloat()
            .expandDims(0)
    );

    let outputTensor = null;
    try {
        const rawOutput = model.predict(inputTensor);
        outputTensor = Array.isArray(rawOutput) ? rawOutput[0] : rawOutput;

        if (!outputTensor) {
            throw new Error('Leaf validator returned no output tensor.');
        }

        if (Array.isArray(rawOutput)) {
            rawOutput.slice(1).forEach((tensor) => tensor?.dispose?.());
        }

        const scores = await outputTensor.data();
        if (scores.length !== 1 || !Number.isFinite(scores[0])) {
            throw new Error('Leaf validator returned an invalid probability score.');
        }

        // Output is already a sigmoid probability: >= 0.5 means PLANT_LEAF, < 0.5 means NON_PLANT.
        const leafProbability = scores[0];
        return {
            leafProbability,
            isPlantLeaf: leafProbability >= LEAF_VALIDATOR_THRESHOLD
        };
    } finally {
        inputTensor.dispose();
        outputTensor?.dispose?.();
    }
};

const runPlantDiseasePrediction = async (bundle, imgElement) => {
    const { tf, model, labels } = bundle;

    if (!imgElement || !imgElement.complete || imgElement.naturalWidth === 0) {
        throw new Error('Image is not ready for analysis.');
    }

    // Keep raw float32 values in [0, 255]; the GraphModel contains Rescaling to [-1, 1].
    const inputTensor = tf.tidy(() =>
        tf.browser
            .fromPixels(imgElement, 3)
            .resizeBilinear([INPUT_SIZE, INPUT_SIZE])
            .toFloat()
            .expandDims(0)
    );

    let outputTensor = null;
    try {
        const rawOutput = model.predict(inputTensor);
        outputTensor = Array.isArray(rawOutput) ? rawOutput[0] : rawOutput;

        if (!outputTensor) {
            throw new Error('Model returned no output tensor.');
        }

        if (Array.isArray(rawOutput)) {
            rawOutput.slice(1).forEach((tensor) => tensor?.dispose?.());
        }

        const probabilities = await outputTensor.data();
        if (probabilities.length !== labels.length) {
            throw new Error(
                `Prediction output size (${probabilities.length}) does not match label count (${labels.length})`
            );
        }

        // Outputs already pass through Softmax inside the GraphModel; do not apply softmax again.
        const ranked = Array.from(probabilities, (prob, index) => ({
            rawLabel: labels[index],
            probability: Number.isFinite(prob) ? prob : 0
        })).sort((a, b) => b.probability - a.probability);

        return ranked.slice(0, 3).map((item) => {
            const parsed = parsePlantVillageLabel(item.rawLabel);
            const confidenceValue = item.probability * 100;
            return {
                ...parsed,
                probability: item.probability,
                confidenceValue,
                confidence: confidenceValue.toFixed(1)
            };
        });
    } finally {
        inputTensor.dispose();
        outputTensor?.dispose?.();
    }
};

const TopPredictionsList = ({ predictions, title = 'Top 3 Model Predictions' }) => {
    if (!predictions || predictions.length === 0) return null;

    return (
        <div className="p-4 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5 text-left">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                {title}
            </p>
            {predictions.map((pred, idx) => (
                <div key={pred.rawLabel} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`truncate ${idx === 0 ? 'font-bold text-slate-800 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                            {idx + 1}. {pred.crop} — {pred.condition}
                        </span>
                        <span className="font-mono font-bold text-slate-600 dark:text-slate-300 shrink-0">
                            {pred.confidence}%
                        </span>
                    </div>
                    <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                            className={`h-full rounded-full ${
                                idx === 0
                                    ? pred.isHealthy
                                        ? 'bg-green-500'
                                        : 'bg-primary-500'
                                    : 'bg-slate-400 dark:bg-slate-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, pred.confidenceValue))}%` }}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
};

const FieldAccuracyNote = ({ isLowConfidence }) => (
    <div className={`p-4 rounded-2xl border flex items-start gap-3 text-left ${
        isLowConfidence
            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
    }`}>
        {isLowConfidence ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        ) : (
            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        )}
        <p className={`text-xs leading-relaxed ${
            isLowConfidence
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-slate-600 dark:text-slate-400'
        }`}>
            {isLowConfidence && (
                <span className="font-bold">Low confidence prediction. </span>
            )}
            This model was trained on lab-condition PlantVillage images across 14 crops (38 classes). Real field photos, mixed symptoms, or unsupported crops may produce lower accuracy.
        </p>
    </div>
);

const AICropScan = () => {
    const { t, lang } = useLanguage();
    const navigate = useNavigate();
    const [validatorBundle, setValidatorBundle] = useState(null);
    const [bundle, setBundle] = useState(null);
    const [modelError, setModelError] = useState(null);
    const [image, setImage] = useState(null);
    const [isScanning, setIsScanning] = useState(false);
    const [progress, setProgress] = useState(0);
    const [scanStep, setScanStep] = useState('');
    const [result, setResult] = useState(null);

    const fileInputRef = useRef(null);
    const imageRef = useRef(null);
    const progressIntervalRef = useRef(null);
    const finishTimeoutRef = useRef(null);
    const isMountedRef = useRef(true);
    const scanRunIdRef = useRef(0);

    const clearScanTimers = useCallback(() => {
        if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
        }
        if (finishTimeoutRef.current) {
            clearTimeout(finishTimeoutRef.current);
            finishTimeoutRef.current = null;
        }
    }, []);

    useEffect(() => {
        isMountedRef.current = true;

        Promise.all([loadLeafValidatorBundle(), loadPlantDiseaseBundle()])
            .then(([loadedValidator, loadedBundle]) => {
                if (!isMountedRef.current) return;
                setValidatorBundle(loadedValidator);
                setBundle(loadedBundle);
                setModelError(null);
            })
            .catch((error) => {
                console.error('Error loading AI crop scan models:', error);
                if (!isMountedRef.current) return;
                setModelError(error?.message || 'Failed to load AI models.');
                toast.error('Failed to load AI models. Please check connection and retry.');
            });

        return () => {
            isMountedRef.current = false;
            scanRunIdRef.current += 1;
            clearScanTimers();
        };
    }, [clearScanTimers]);

    const resetScan = useCallback(() => {
        scanRunIdRef.current += 1;
        clearScanTimers();
        setIsScanning(false);
        setProgress(0);
        setScanStep('');
        setImage(null);
        setResult(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }, [clearScanTimers]);

    const handleRetryModelLoad = useCallback(() => {
        setModelError(null);
        Promise.all([loadLeafValidatorBundle(), loadPlantDiseaseBundle()])
            .then(([loadedValidator, loadedBundle]) => {
                if (!isMountedRef.current) return;
                setValidatorBundle(loadedValidator);
                setBundle(loadedBundle);
                toast.success('AI models loaded successfully.');
            })
            .catch((error) => {
                console.error('Retry loading AI crop scan models failed:', error);
                if (!isMountedRef.current) return;
                setModelError(error?.message || 'Failed to load AI models.');
                toast.error('Failed to load AI models. Please try again.');
            });
    }, []);

    const handleImageUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        clearScanTimers();
        scanRunIdRef.current += 1;
        const uploadRunId = scanRunIdRef.current;

        const reader = new FileReader();
        reader.onload = (event) => {
            if (!isMountedRef.current || scanRunIdRef.current !== uploadRunId) return;
            setImage(event.target?.result || null);
            setResult(null);
            setIsScanning(false);
            setProgress(0);
            setScanStep('');
        };
        reader.onerror = () => {
            if (!isMountedRef.current || scanRunIdRef.current !== uploadRunId) return;
            toast.error('Could not read the selected image file.');
        };
        reader.readAsDataURL(file);
    };

    const startScan = async () => {
        if (!validatorBundle || !bundle) {
            if (modelError) {
                toast.error('AI models failed to load. Please retry loading the models.');
            } else {
                toast.warn('AI Models are still initializing...');
            }
            return;
        }

        clearScanTimers();
        const runId = ++scanRunIdRef.current;

        let stepIndex = 0;
        const advanceScanStep = (targetIndex, customLabel) => {
            if (targetIndex < stepIndex) return;
            stepIndex = targetIndex;
            setScanStep(customLabel || SCAN_STEPS[targetIndex]);
        };

        setIsScanning(true);
        setProgress(0);
        advanceScanStep(0);

        progressIntervalRef.current = setInterval(() => {
            if (!isMountedRef.current || scanRunIdRef.current !== runId) {
                clearScanTimers();
                return;
            }
            setProgress((prev) => {
                if (prev >= 90) return 90;
                const next = prev + 1;
                if (next % 15 === 0) {
                    // Never overwrite a later step or jump to disease prediction before validation passes.
                    const maxTimerStep = stepIndex >= 3 ? SCAN_STEPS.length - 1 : 2;
                    const nextStepIndex = stepIndex + 1;
                    if (nextStepIndex <= maxTimerStep) {
                        advanceScanStep(nextStepIndex);
                    }
                }
                return next;
            });
        }, 150);

        try {
            // Gate 0: Genuine binary leaf validator runs before the 38-class disease model.
            advanceScanStep(2);
            const leafValidation = await runLeafValidation(validatorBundle, imageRef.current);

            if (!isMountedRef.current || scanRunIdRef.current !== runId) return;

            if (!leafValidation.isPlantLeaf) {
                clearScanTimers();
                setProgress(100);
                setScanStep('Leaf validation complete.');

                const scanId = String(Date.now()).slice(-4);
                finishTimeoutRef.current = setTimeout(() => {
                    if (!isMountedRef.current || scanRunIdRef.current !== runId) return;
                    setIsScanning(false);
                    setResult({
                        type: 'rejected',
                        scanId,
                        message: REJECTED_MESSAGE,
                        raw_prediction: 'unverified_image'
                    });
                    toast.warn('Cannot analyse this photo. Please upload a clear leaf photo.');
                }, 600);
                return;
            }

            advanceScanStep(3, 'Leaf confirmed. Running PlantVillage model...');
            const topPredictions = await runPlantDiseasePrediction(bundle, imageRef.current);
            const greenRatio = estimateGreenPixelRatio(imageRef.current);

            if (!isMountedRef.current || scanRunIdRef.current !== runId) return;

            clearScanTimers();
            setProgress(100);
            setScanStep('Diagnosis complete.');

            const top = topPredictions[0];
            const second = topPredictions[1];
            const topProb = top?.probability ?? 0;
            const secondProb = second?.probability ?? 0;
            const margin = topProb - secondProb;
            const passesConfidence = topProb >= MIN_CONFIDENCE;
            const passesMargin = margin >= MIN_MARGIN;
            const passesGreenHeuristic = greenRatio !== null && greenRatio >= MIN_GREEN_RATIO;
            const scanId = String(Date.now()).slice(-4);

            finishTimeoutRef.current = setTimeout(() => {
                if (!isMountedRef.current || scanRunIdRef.current !== runId) return;
                setIsScanning(false);

                if (!passesConfidence || !passesMargin || !passesGreenHeuristic) {
                    setResult({
                        type: 'rejected',
                        scanId,
                        message: REJECTED_MESSAGE,
                        raw_prediction: 'unverified_image'
                    });
                    toast.warn('Cannot analyse this photo. Please upload a clear leaf photo.');
                    return;
                }

                if (top.isHealthy) {
                    setResult({
                        type: 'healthy',
                        scanId,
                        name: top.displayName,
                        crop: top.crop,
                        condition: top.condition,
                        raw_prediction: top.rawLabel,
                        confidence: top.confidence,
                        confidenceValue: top.confidenceValue,
                        isLowConfidence: false,
                        topPredictions
                    });
                    toast.success(`Scan complete: ${top.crop} appears healthy.`);
                    return;
                }

                const matchedGuidance = EXACT_DISEASE_GUIDANCE[top.rawLabel] || null;
                setResult({
                    type: 'disease',
                    scanId,
                    name: top.displayName,
                    crop: top.crop,
                    condition: top.condition,
                    raw_prediction: top.rawLabel,
                    confidence: top.confidence,
                    confidenceValue: top.confidenceValue,
                    isLowConfidence: false,
                    topPredictions,
                    guidance: matchedGuidance
                });
                toast.success('AI Crop Scan complete.');
            }, 600);
        } catch (error) {
            console.error('Scan error:', error);
            if (!isMountedRef.current || scanRunIdRef.current !== runId) return;
            clearScanTimers();
            setIsScanning(false);
            setProgress(0);
            setScanStep('');
            toast.error('Analysis failed. Try again with a clearer image.');
        }
    };

    const downloadReport = async () => {
        if (!result) return;
        try {
            const { jsPDF } = await import('jspdf');
            const doc = new jsPDF();
            doc.setFontSize(22);
            doc.text('GramAI Crop Health Report', 20, 20);
            doc.setFontSize(12);

            if (result.type === 'rejected') {
                doc.text('Status: Image not verified for diagnosis', 20, 38);
                doc.text(doc.splitTextToSize(result.message, 170), 20, 48);
            } else if (result.type === 'healthy') {
                doc.text(`Crop: ${result.crop}`, 20, 38);
                doc.text('Status: Healthy (No disease detected)', 20, 46);
                doc.text(`Confidence: ${result.confidence}%`, 20, 54);
                doc.text(`Model Label: ${result.raw_prediction}`, 20, 62);
            } else if (result.type === 'disease') {
                doc.text(`Crop: ${result.crop}`, 20, 38);
                doc.text(`Detected Condition: ${result.condition}`, 20, 46);
                doc.text(`Confidence: ${result.confidence}%`, 20, 54);
                doc.text(`Model Label: ${result.raw_prediction}`, 20, 62);
                if (result.guidance) {
                    doc.text(`Reference Severity (Demo): ${result.guidance.severity}`, 20, 72);
                    doc.text(`Reference Treatment: ${result.guidance.treatment}`, 20, 80);
                    doc.text('Prevention Steps:', 20, 92);
                    doc.text(doc.splitTextToSize(result.guidance.prevention, 170), 20, 100);
                } else {
                    doc.text('Guidance: No verified crop-specific treatment is linked for this class yet.', 20, 74);
                    doc.text('Please consult a local agricultural officer or Krishi Vigyan Kendra.', 20, 82);
                }
            }

            if (result.type !== 'rejected' && result.topPredictions?.length) {
                doc.setFontSize(11);
                doc.text('Top 3 Predictions:', 20, 125);
                result.topPredictions.forEach((pred, idx) => {
                    doc.text(`${idx + 1}. ${pred.crop} - ${pred.condition}: ${pred.confidence}%`, 24, 134 + idx * 8);
                });
            }

            doc.setFontSize(9);
            doc.text(
                doc.splitTextToSize(
                    'Disclaimer: Trained on lab-condition PlantVillage images. Real field photo accuracy may differ. Always confirm with an agricultural expert before treatment.',
                    170
                ),
                20,
                168
            );

            const safeFileLabel = String(result.raw_prediction || 'crop_scan').replace(/[^a-zA-Z0-9_-]/g, '_');
            doc.save(`gramai_report_${safeFileLabel}.pdf`);
        } catch (error) {
            console.error('PDF export error:', error);
            toast.error('Failed to generate PDF report.');
        }
    };

    const modelsReady = Boolean(validatorBundle && bundle);

    const statusBadgeClass = modelsReady
        ? 'bg-green-100 text-green-600'
        : modelError
        ? 'bg-red-100 text-red-600'
        : 'bg-amber-100 text-amber-600 animate-pulse';

    const statusDotClass = modelsReady
        ? 'bg-green-600'
        : modelError
        ? 'bg-red-600'
        : 'bg-amber-600';

    const statusText = modelsReady
        ? 'Leaf Validator + PlantVillage Active'
        : modelError
        ? 'Model Load Failed'
        : 'Loading AI Models...';

    return (
        <div className="max-w-4xl mx-auto space-y-8 pb-12">
            <div className="text-center">
                <h2 className="text-4xl font-black mb-2">{t('aiScan')} Sentinel</h2>
                <p className="text-slate-500 dark:text-slate-400">
                    {lang === 'mr'
                        ? 'तुमच्या पिकाच्या पानाचा फोटो अपलोड करा (PlantVillage 38-वर्ग मॉडेल).'
                        : 'Upload a clear photo of your crop leaf for PlantVillage disease screening (38 classes).'}
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="glass-card p-8 rounded-[40px] flex flex-col items-center justify-center relative overflow-hidden group min-h-[400px]">
                    {image ? (
                        <div className="relative w-full h-full rounded-3xl overflow-hidden shadow-2xl bg-black">
                            <img
                                ref={imageRef}
                                src={image}
                                alt="Crop"
                                className="w-full h-full object-contain"
                                onLoad={() => !result && !isScanning && startScan()}
                            />
                            {isScanning && (
                                <>
                                    <div className="absolute inset-0 bg-primary-600/20 backdrop-blur-[1px]"></div>
                                    <motion.div
                                        className="absolute top-0 left-0 right-0 h-1 bg-primary-400 shadow-[0_0_20px_#4ade80]"
                                        animate={{ top: ['0%', '100%', '0%'] }}
                                        transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="bg-black/50 backdrop-blur-md px-6 py-3 rounded-2xl flex flex-col items-center gap-2">
                                            <div className="flex items-center gap-3">
                                                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                                <span className="text-white font-bold text-lg">{progress}%</span>
                                            </div>
                                            <p className="text-xs text-white/80 font-mono uppercase tracking-widest animate-pulse">Running Neural Inference...</p>
                                            <p className="text-[10px] text-primary-400 font-mono animate-pulse">{scanStep}</p>
                                        </div>
                                    </div>
                                    <div className="absolute inset-0 pointer-events-none">
                                        {PULSE_SPOTS.map((spot, i) => (
                                            <motion.div
                                                key={i}
                                                className="absolute w-12 h-12 border-2 border-primary-500/50 rounded-full"
                                                initial={{ scale: 0, opacity: 0 }}
                                                animate={{
                                                    scale: [1, 1.5, 1],
                                                    opacity: [0, 0.5, 0],
                                                    left: [spot.startLeft, spot.endLeft],
                                                    top: [spot.startTop, spot.endTop]
                                                }}
                                                transition={{
                                                    duration: 3,
                                                    repeat: Infinity,
                                                    delay: i * 0.5,
                                                    ease: 'easeInOut'
                                                }}
                                            />
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    ) : (
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full h-full border-4 border-dashed border-slate-200 dark:border-slate-800 rounded-[40px] flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-all p-8 text-center"
                        >
                            <div className="mb-6 p-6 bg-primary-50 dark:bg-primary-950/30 rounded-full animate-float">
                                <Scan className="w-12 h-12 text-primary-600" />
                            </div>
                            <h4 className="text-xl font-bold mb-2">Initialize AI Sentinel</h4>
                            <p className="text-sm text-slate-500">Upload high-res leaf image for real-time edge analysis</p>
                        </div>
                    )}
                    <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
                        {modelError && (
                            <button
                                type="button"
                                onClick={handleRetryModelLoad}
                                className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/90 text-red-600 border border-red-200 hover:bg-red-50 transition-colors"
                            >
                                Retry
                            </button>
                        )}
                        <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${statusBadgeClass}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${statusDotClass}`}></div>
                            {statusText}
                        </div>
                    </div>
                    <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                </div>

                <div className="space-y-6">
                    <AnimatePresence mode="wait">
                        {!result ? (
                            <motion.div
                                key="placeholder"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="glass-card p-8 rounded-3xl h-full flex flex-col items-center justify-center text-center text-slate-400"
                            >
                                <Scan className="w-16 h-16 mb-4 opacity-20" />
                                <p>Upload an image to see <br />AI analysis results here.</p>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="result"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                className="space-y-6"
                            >
                                {result.type === 'rejected' ? (
                                    <div className="glass-card p-8 rounded-[40px] border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-center space-y-6">
                                        <div className="mx-auto w-16 h-16 bg-slate-200 dark:bg-slate-700 rounded-full flex items-center justify-center">
                                            <AlertTriangle className="w-8 h-8 text-slate-600 dark:text-slate-300" />
                                        </div>
                                        <p className="text-base font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
                                            {result.message}
                                        </p>
                                        <div className="flex gap-3">
                                            <button
                                                type="button"
                                                onClick={downloadReport}
                                                className="btn-secondary flex-1 py-3.5 flex items-center justify-center gap-2 text-sm"
                                            >
                                                <FileText className="w-4 h-4" /> Download PDF
                                            </button>
                                            <button
                                                type="button"
                                                onClick={resetScan}
                                                className="btn-primary flex-1 py-3.5 flex items-center justify-center gap-2 text-sm"
                                            >
                                                <RefreshCcw className="w-4 h-4" /> Retake Photo
                                            </button>
                                        </div>
                                    </div>
                                ) : result.type === 'healthy' ? (
                                    <>
                                        <div className="glass-card p-8 rounded-3xl border-l-[12px] border-l-green-500 space-y-5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold px-3 py-1 bg-green-100 text-green-700 rounded-full uppercase tracking-wider flex items-center gap-1.5">
                                                    <ShieldCheck className="w-3.5 h-3.5" /> Healthy Leaf
                                                </span>
                                                <span className="text-2xl font-black text-slate-400">#{result.scanId}</span>
                                            </div>
                                            <div>
                                                <h3 className="text-3xl font-black text-slate-800 dark:text-white mb-1">{result.crop}</h3>
                                                <p className="text-sm font-bold text-green-600">No disease detected ({result.condition})</p>
                                            </div>
                                            <div className="flex flex-col gap-1">
                                                <div className="flex items-center gap-2 text-green-600 font-bold">
                                                    <CheckCircle2 className="w-5 h-5" /> {result.confidence}% Confidence
                                                </div>
                                                <p className="text-[10px] font-mono text-slate-400">Model Class: {result.raw_prediction}</p>
                                            </div>

                                            <TopPredictionsList predictions={result.topPredictions} />
                                            <FieldAccuracyNote isLowConfidence={result.isLowConfidence} />
                                        </div>

                                        <div className="glass-card p-8 rounded-3xl space-y-4">
                                            <h4 className="font-bold flex items-center gap-2">
                                                <Sprout className="w-5 h-5 text-primary-500" /> General Preventive Care
                                            </h4>
                                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                                Continue regular field monitoring, balanced watering, and good airflow around plants. If spots, wilting, or pests appear later, scan again or consult a local agricultural officer.
                                            </p>
                                            <div className="flex gap-4 pt-4">
                                                <button type="button" onClick={downloadReport} className="btn-primary flex-1 flex items-center justify-center gap-2">
                                                    <FileText className="w-4 h-4" /> Download PDF
                                                </button>
                                                <button type="button" onClick={resetScan} className="p-4 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 transition-all">
                                                    <RefreshCcw className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="glass-card p-8 rounded-3xl border-l-[12px] border-l-red-500 space-y-5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold px-3 py-1 bg-red-100 text-red-600 rounded-full uppercase tracking-wider">
                                                    {result.guidance ? `Severity: ${result.guidance.severity} (Demo)` : 'Disease Detected'}
                                                </span>
                                                <span className="text-2xl font-black text-slate-400">#{result.scanId}</span>
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                                                    Crop: {result.crop}
                                                </p>
                                                <h3 className="text-3xl font-black text-slate-800 dark:text-white">{result.condition}</h3>
                                            </div>
                                            <div className="flex flex-col gap-1">
                                                <div className={`flex items-center gap-2 font-bold ${result.isLowConfidence ? 'text-amber-600' : 'text-primary-600'}`}>
                                                    {result.isLowConfidence ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                                                    {result.confidence}% Confidence
                                                </div>
                                                <p className="text-[10px] font-mono text-slate-400">Model Class: {result.raw_prediction}</p>
                                            </div>

                                            <TopPredictionsList predictions={result.topPredictions} />
                                            <FieldAccuracyNote isLowConfidence={result.isLowConfidence} />

                                            {result.guidance && (
                                                <>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                                                            <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Estimated Loss (Demo)</p>
                                                            <p className="text-xl font-bold text-red-500">{result.guidance.loss}%</p>
                                                        </div>
                                                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl relative overflow-hidden group">
                                                            <div className="relative z-10">
                                                                <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Recommended Medicine</p>
                                                                <p className="text-sm font-bold truncate text-green-600">{result.guidance.treatment}</p>
                                                            </div>
                                                            {result.guidance.medicine_img && (
                                                                <img src={result.guidance.medicine_img} alt="Medicine" className="absolute right-0 bottom-0 w-16 h-16 object-contain opacity-80 group-hover:scale-110 transition-transform" />
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="p-5 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-800">
                                                        <h4 className="font-bold text-blue-700 dark:text-blue-400 mb-2 flex items-center gap-2">
                                                            <Droplets className="w-4 h-4" /> How it benefits? (Mechanism)
                                                        </h4>
                                                        <p className="text-xs text-slate-700 dark:text-slate-300 italic">"{result.guidance.mechanism}"</p>
                                                    </div>

                                                    <div className="p-5 bg-green-50 dark:bg-green-900/20 rounded-2xl border border-green-100 dark:border-green-800">
                                                        <h4 className="font-bold text-green-700 dark:text-green-400 mb-2 flex items-center gap-2">
                                                            <Leaf className="w-4 h-4" /> Solution & Usage
                                                        </h4>
                                                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{result.guidance.solution}</p>
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        <div className="glass-card p-8 rounded-3xl space-y-4">
                                            {result.guidance ? (
                                                <>
                                                    <h4 className="font-bold flex items-center gap-2">
                                                        <Sprout className="w-5 h-5 text-primary-500" /> Prevention Steps
                                                    </h4>
                                                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                                        {result.guidance.prevention}
                                                    </p>
                                                    <div
                                                        className="mt-4 p-4 rounded-2xl bg-gradient-to-r from-amber-200 to-yellow-400 flex items-center justify-between shadow-lg transform hover:scale-[1.02] transition-transform cursor-pointer"
                                                        onClick={() => navigate('/agri-market')}
                                                    >
                                                        <div>
                                                            <p className="font-black text-amber-900 text-sm uppercase tracking-wider">GramAI Offer</p>
                                                            <p className="font-bold text-amber-900 text-lg">Buy {result.guidance.treatment.split(' ')[0]} at 20% OFF</p>
                                                        </div>
                                                        <div className="bg-white text-amber-900 p-2 rounded-full shadow-sm">
                                                            <ShoppingBag className="w-6 h-6" />
                                                        </div>
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <h4 className="font-bold flex items-center gap-2">
                                                        <Sprout className="w-5 h-5 text-primary-500" /> General Guidance
                                                    </h4>
                                                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                                        Specific medicine and dosage details are not yet verified for <strong>{result.condition}</strong> in <strong>{result.crop}</strong>. Inspect nearby plants for similar symptoms, avoid spreading moisture across affected foliage, and consult a local agricultural officer or Krishi Vigyan Kendra before applying any treatment.
                                                    </p>
                                                </>
                                            )}

                                            <div className="flex gap-4 pt-4">
                                                <button type="button" onClick={downloadReport} className="btn-primary flex-1 flex items-center justify-center gap-2">
                                                    <FileText className="w-4 h-4" /> Download PDF
                                                </button>
                                                <button type="button" onClick={resetScan} className="p-4 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 transition-all">
                                                    <RefreshCcw className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
};

export default AICropScan;

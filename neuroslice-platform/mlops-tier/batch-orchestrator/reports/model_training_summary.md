# Model Training Summary

Generated at: `2026-06-09T04:06:08+00:00`
Registry updated at: `2026-06-09T04:06:06+00:00`

## Dataset Processed Status

| Model | Status | Path |
| --- | --- | --- |
| congestion_5g | processed | `data/processed/congestion_5g_processed.npz` |
| congestion_6g | processed | `data/processed/6g_processed.csv` |
| sla_5g | processed | `data/processed/sla_5g_processed.npz` |
| sla_6g | processed | `data/processed/sla_6g_processed.npz` |
| slice_type_5g | processed | `data/processed/slice_type_5g_processed.npz` |
| slice_type_6g | processed | `data/processed/slice_type_6g_processed.npz` |

## Latest Model Lifecycle Results

### congestion_5g (v2)

- Model family: `pytorch_lstm`
- Task type: `binary_classification`
- Created at: `2026-06-06T13:27:21+00:00`
- MLflow run ID: `59d9673a8b5640caa380bb46eb111ce4`
- Experiment: `neuroslice-aiops`
- Quality gate: `fail`
- Stage: `rejected`
- Promoted: `False`
- Promotion decision: `rejected`
- Artifact format: `onnx_fp16`
- Local artifact: `congestion_5g_lstm_traced.pt`
- Artifact URI: `s3://mlflow-artifacts/1/59d9673a8b5640caa380bb46eb111ce4/artifacts/models/congestion_5g_lstm_traced.pt`
- ONNX artifact URI: `s3://mlflow-artifacts/1/59d9673a8b5640caa380bb46eb111ce4/artifacts/onnx/congestion_5g.onnx`
- ONNX FP16 artifact: `s3://mlflow-artifacts/1/59d9673a8b5640caa380bb46eb111ce4/artifacts/onnx/congestion_5g_fp16.onnx`
- Preprocessor URI: `s3://mlflow-artifacts/1/59d9673a8b5640caa380bb46eb111ce4/artifacts/preprocessing/preprocessor_congestion_5g.pkl`
- ONNX export status: `success`
- Reason: val_precision=0.1786 is below 0.50; congestion_5g is not auto-promoted on AUC alone.

| Metric | Value |
| --- | --- |
| val_accuracy | `0.985357` |
| val_f1 | `0.227273` |
| val_precision | `0.178571` |
| val_recall | `0.312500` |
| val_roc_auc | `0.971081` |

### congestion_6g (v2)

- Model family: `pytorch_lstm`
- Task type: `regression_forecast`
- Created at: `2026-06-06T13:39:02+00:00`
- MLflow run ID: `a1541621ca18492da61a6267261bb275`
- Experiment: `neuroslice-aiops`
- Quality gate: `pass`
- Stage: `staging`
- Promoted: `False`
- Promotion decision: `candidate`
- Artifact format: `onnx_fp16`
- Local artifact: `congestion_6g_lstm_traced.pt`
- Artifact URI: `s3://mlflow-artifacts/1/a1541621ca18492da61a6267261bb275/artifacts/models/congestion_6g_lstm_traced.pt`
- ONNX artifact URI: `s3://mlflow-artifacts/1/a1541621ca18492da61a6267261bb275/artifacts/onnx/congestion_6g.onnx`
- ONNX FP16 artifact: `s3://mlflow-artifacts/1/a1541621ca18492da61a6267261bb275/artifacts/onnx/congestion_6g_fp16.onnx`
- Preprocessor URI: `n/a`
- ONNX export status: `success`
- Reason: val_mae=0.0786 meets the < 5.0 rule.

| Metric | Value |
| --- | --- |
| val_mae | `0.078634` |
| val_mape | `60.197706` |
| val_rmse | `0.096935` |

### sla_5g (v5)

- Model family: `xgboost_classifier`
- Task type: `binary_classification`
- Created at: `2026-06-09T04:06:05+00:00`
- MLflow run ID: `9ebd9c2706024148a7c816cc2b7bf655`
- Experiment: `neuroslice-aiops`
- Quality gate: `pass`
- Stage: `production`
- Promoted: `True`
- Promotion decision: `promoted`
- Artifact format: `onnx_fp16`
- Local artifact: `sla_5g_model.ubj`
- Artifact URI: `s3://mlflow-artifacts/1/9ebd9c2706024148a7c816cc2b7bf655/artifacts/models/sla_5g_model.ubj`
- ONNX artifact URI: `s3://mlflow-artifacts/1/9ebd9c2706024148a7c816cc2b7bf655/artifacts/onnx/sla_5g.onnx`
- ONNX FP16 artifact: `s3://mlflow-artifacts/1/9ebd9c2706024148a7c816cc2b7bf655/artifacts/onnx/sla_5g_fp16.onnx`
- Preprocessor URI: `s3://mlflow-artifacts/1/9ebd9c2706024148a7c816cc2b7bf655/artifacts/preprocessing/scaler_sla_5g.pkl`
- ONNX export status: `success`
- Reason: val_roc_auc=0.9901 meets the >= 0.75 rule.

| Metric | Value |
| --- | --- |
| val_accuracy | `0.942536` |
| val_f1 | `0.890630` |
| val_precision | `0.802825` |
| val_recall | `1.000000` |
| val_roc_auc | `0.990077` |

### sla_6g (v2)

- Model family: `xgboost_classifier`
- Task type: `binary_classification`
- Created at: `2026-06-06T13:25:11+00:00`
- MLflow run ID: `ce68f9be4fd242f98a98b2713572d9c1`
- Experiment: `neuroslice-aiops`
- Quality gate: `pass`
- Stage: `production`
- Promoted: `True`
- Promotion decision: `promoted`
- Artifact format: `onnx_fp16`
- Local artifact: `sla_6g_model.ubj`
- Artifact URI: `s3://mlflow-artifacts/1/ce68f9be4fd242f98a98b2713572d9c1/artifacts/models/sla_6g_model.ubj`
- ONNX artifact URI: `s3://mlflow-artifacts/1/ce68f9be4fd242f98a98b2713572d9c1/artifacts/onnx/sla_6g.onnx`
- ONNX FP16 artifact: `s3://mlflow-artifacts/1/ce68f9be4fd242f98a98b2713572d9c1/artifacts/onnx/sla_6g_fp16.onnx`
- Preprocessor URI: `s3://mlflow-artifacts/1/ce68f9be4fd242f98a98b2713572d9c1/artifacts/preprocessing/scaler_sla_6g.pkl`
- ONNX export status: `success`
- Reason: val_roc_auc=0.9736 meets the >= 0.75 rule.

| Metric | Value |
| --- | --- |
| val_accuracy | `0.888388` |
| val_f1 | `0.897941` |
| val_precision | `0.912558` |
| val_recall | `0.883784` |
| val_roc_auc | `0.973591` |

### slice_type_5g (v2)

- Model family: `lightgbm_classifier`
- Task type: `multiclass_classification`
- Created at: `2026-06-06T13:39:14+00:00`
- MLflow run ID: `3664a94316a845bb9aa7cf4ea623dfaf`
- Experiment: `neuroslice-aiops`
- Quality gate: `pass`
- Stage: `production`
- Promoted: `True`
- Promotion decision: `promoted`
- Artifact format: `onnx_fp16`
- Local artifact: `slice_type_5g_model.pkl`
- Artifact URI: `s3://mlflow-artifacts/1/3664a94316a845bb9aa7cf4ea623dfaf/artifacts/models/slice_type_5g_model.pkl`
- ONNX artifact URI: `s3://mlflow-artifacts/1/3664a94316a845bb9aa7cf4ea623dfaf/artifacts/onnx/slice_type_5g.onnx`
- ONNX FP16 artifact: `s3://mlflow-artifacts/1/3664a94316a845bb9aa7cf4ea623dfaf/artifacts/onnx/slice_type_5g_fp16.onnx`
- Preprocessor URI: `s3://mlflow-artifacts/1/3664a94316a845bb9aa7cf4ea623dfaf/artifacts/preprocessing/label_encoder_slice_type_5g.pkl`
- ONNX export status: `success`
- Reason: val_accuracy=0.8926 meets the >= 0.80 rule.

| Metric | Value |
| --- | --- |
| val_accuracy | `0.892559` |
| val_f1 | `0.881478` |
| val_f1_class_1 | `0.908272` |
| val_f1_class_2 | `0.701991` |
| val_f1_class_3 | `1.000000` |
| val_precision | `0.910614` |
| val_recall | `0.892559` |

### slice_type_6g (v2)

- Model family: `xgboost_classifier`
- Task type: `multiclass_classification`
- Created at: `2026-06-06T13:39:25+00:00`
- MLflow run ID: `3681ea18d52242ee8a9e3486ae1b3112`
- Experiment: `neuroslice-aiops`
- Quality gate: `pass`
- Stage: `production`
- Promoted: `True`
- Promotion decision: `promoted`
- Artifact format: `onnx_fp16`
- Local artifact: `slice_type_6g_model.ubj`
- Artifact URI: `s3://mlflow-artifacts/1/3681ea18d52242ee8a9e3486ae1b3112/artifacts/models/slice_type_6g_model.ubj`
- ONNX artifact URI: `s3://mlflow-artifacts/1/3681ea18d52242ee8a9e3486ae1b3112/artifacts/onnx/slice_type_6g.onnx`
- ONNX FP16 artifact: `s3://mlflow-artifacts/1/3681ea18d52242ee8a9e3486ae1b3112/artifacts/onnx/slice_type_6g_fp16.onnx`
- Preprocessor URI: `s3://mlflow-artifacts/1/3681ea18d52242ee8a9e3486ae1b3112/artifacts/preprocessing/label_encoder_slice_type_6g.pkl`
- ONNX export status: `success`
- Reason: val_accuracy=1.0000 meets the >= 0.80 rule.

| Metric | Value |
| --- | --- |
| val_accuracy | `1.000000` |
| val_f1 | `1.000000` |
| val_f1_score | `1.000000` |
| val_precision | `1.000000` |
| val_recall | `1.000000` |

Warnings:
- Suspicious 100% validation accuracy detected; possible leakage.

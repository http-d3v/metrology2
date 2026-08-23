from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import List
from pydantic import BaseModel

from oiml_engine import (
    OIMLR76PythonEngine,
    AccuracyClass,
    InspectionType,
    InstrumentProfile,
    WeighingPointInput,
    WeighingPointResult,
    RepeatabilityRunInput,
    RepeatabilityResult,
)

app = FastAPI(
    title="OIML R-76 NAWI Legal Metrology API",
    description="REST API service for legal metrology Non-Automatic Weighing Instruments compliance, error computation, and certificate verification.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class WeighingEvaluationRequest(BaseModel):
    instrument: InstrumentProfile
    zero_delta_l: float
    points: List[WeighingPointInput]
    inspection_type: InspectionType = InspectionType.INITIAL_VERIFICATION


class RepeatabilityEvaluationRequest(BaseModel):
    instrument: InstrumentProfile
    test_load_l: float
    runs: List[RepeatabilityRunInput]
    inspection_type: InspectionType = InspectionType.INITIAL_VERIFICATION


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "standard": "OIML R 76-1:2006 / OIML R 76-2:2007",
        "system": "NAWI Verification Engine",
    }


@app.post("/api/verify/weighing", response_model=List[WeighingPointResult])
def evaluate_weighing_points(req: WeighingEvaluationRequest):
    d_or_e = req.instrument.actual_interval_d if req.instrument.actual_interval_d > 0 else req.instrument.verification_interval_e
    p0 = OIMLR76PythonEngine.calculate_turning_point_p(0.0, req.zero_delta_l, d_or_e)
    e0 = p0 - 0.0

    results = []
    for pt in req.points:
        res = OIMLR76PythonEngine.evaluate_weighing_point(
            instrument=req.instrument,
            load_l=pt.load,
            indication_i=pt.indication,
            delta_l=pt.delta_l,
            zero_error_e0=e0,
            inspection_type=req.inspection_type,
            is_decreasing=pt.is_decreasing or False,
        )
        results.append(res)
    return results


@app.post("/api/verify/repeatability", response_model=RepeatabilityResult)
def evaluate_repeatability(req: RepeatabilityEvaluationRequest):
    try:
        return OIMLR76PythonEngine.evaluate_repeatability_test(
            instrument=req.instrument,
            load_l=req.test_load_l,
            runs=req.runs,
            inspection_type=req.inspection_type,
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

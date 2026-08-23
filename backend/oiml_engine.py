"""
OIML R 76-1 / R 76-2 Metrological Calculation Engine in Python
Legal Metrology verification of Non-Automatic Weighing Instruments (NAWI).
"""

from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class AccuracyClass(str, Enum):
    CLASS_I = "Class I (Special)"
    CLASS_II = "Class II (High)"
    CLASS_III = "Class III (Medium)"
    CLASS_IIII = "Class IIII (Ordinary)"


class InspectionType(str, Enum):
    INITIAL_VERIFICATION = "INITIAL_VERIFICATION"
    IN_SERVICE = "IN_SERVICE"


class TestVerdict(str, Enum):
    PASS = "PASS"
    FAIL = "FAIL"


class InstrumentProfile(BaseModel):
    accuracy_class: AccuracyClass
    max_capacity: float
    min_capacity: float
    verification_interval_e: float
    actual_interval_d: float
    unit: str = "kg"
    serial_number: Optional[str] = None
    manufacturer: Optional[str] = None
    model: Optional[str] = None
    tare_max: Optional[float] = None
    num_support_points: Optional[int] = 4


class WeighingPointInput(BaseModel):
    load: float
    indication: float
    delta_l: float
    is_decreasing: Optional[bool] = False


class WeighingPointResult(BaseModel):
    load_l: float
    indication_i: float
    delta_l: float
    direction: str
    indication_before_rounding_p: float
    error_e: float
    corrected_error_ec: float
    error_in_e: float
    mpe_abs: float
    mpe_in_e: float
    verdict: TestVerdict
    deviation_ratio_percent: float


class RepeatabilityRunInput(BaseModel):
    indication: float
    delta_l: float


class RepeatabilityResult(BaseModel):
    test_load_l: float
    mpe_abs: float
    max_indication_p: float
    min_indication_p: float
    difference_delta_p: float
    difference_in_e: float
    verdict: TestVerdict
    runs: List[Dict[str, Any]]


class EccentricityPositionInput(BaseModel):
    position_name: str
    load: float
    indication: float
    delta_l: float


class EccentricityResult(BaseModel):
    recommended_eccentricity_load: float
    zero_error_e0: float
    overall_verdict: TestVerdict
    positions: List[Dict[str, Any]]


class OIMLR76PythonEngine:
    MPE_TIERS = {
        AccuracyClass.CLASS_I: [
            {"max_m": 50000, "mpe_e": 0.5},
            {"max_m": 200000, "mpe_e": 1.0},
            {"max_m": float("inf"), "mpe_e": 1.5},
        ],
        AccuracyClass.CLASS_II: [
            {"max_m": 5000, "mpe_e": 0.5},
            {"max_m": 20000, "mpe_e": 1.0},
            {"max_m": 100000, "mpe_e": 1.5},
        ],
        AccuracyClass.CLASS_III: [
            {"max_m": 500, "mpe_e": 0.5},
            {"max_m": 2000, "mpe_e": 1.0},
            {"max_m": 10000, "mpe_e": 1.5},
        ],
        AccuracyClass.CLASS_IIII: [
            {"max_m": 50, "mpe_e": 0.5},
            {"max_m": 200, "mpe_e": 1.0},
            {"max_m": 1000, "mpe_e": 1.5},
        ],
    }

    @classmethod
    def calculate_scale_intervals_n(cls, instrument: InstrumentProfile) -> float:
        if instrument.verification_interval_e <= 0:
            raise ValueError("Verification scale interval 'e' must be strictly > 0.")
        return instrument.max_capacity / instrument.verification_interval_e

    @classmethod
    def get_mpe_in_e(
        cls,
        accuracy_class: AccuracyClass,
        load_in_e: float,
        inspection_type: InspectionType = InspectionType.INITIAL_VERIFICATION,
    ) -> float:
        m = abs(load_in_e)
        tiers = cls.MPE_TIERS[accuracy_class]
        mpe_in_e = 1.5

        for tier in tiers:
            if m <= tier["max_m"]:
                mpe_in_e = tier["mpe_e"]
                break

        multiplier = 2.0 if inspection_type == InspectionType.IN_SERVICE else 1.0
        return mpe_in_e * multiplier

    @classmethod
    def get_mpe_absolute(
        cls,
        instrument: InstrumentProfile,
        load: float,
        inspection_type: InspectionType = InspectionType.INITIAL_VERIFICATION,
    ) -> float:
        load_in_e = load / instrument.verification_interval_e
        mpe_in_e = cls.get_mpe_in_e(instrument.accuracy_class, load_in_e, inspection_type)
        return round(mpe_in_e * instrument.verification_interval_e, 6)

    @classmethod
    def calculate_turning_point_p(cls, indication_i: float, delta_l: float, interval_d_or_e: float) -> float:
        return indication_i + 0.5 * interval_d_or_e - delta_l

    @classmethod
    def evaluate_weighing_point(
        cls,
        instrument: InstrumentProfile,
        load_l: float,
        indication_i: float,
        delta_l: float,
        zero_error_e0: float = 0.0,
        inspection_type: InspectionType = InspectionType.INITIAL_VERIFICATION,
        is_decreasing: bool = False,
    ) -> WeighingPointResult:
        d_or_e = instrument.actual_interval_d if instrument.actual_interval_d > 0 else instrument.verification_interval_e
        p = cls.calculate_turning_point_p(indication_i, delta_l, d_or_e)
        e = p - load_l
        ec = e - zero_error_e0

        mpe_abs = cls.get_mpe_absolute(instrument, load_l, inspection_type)
        mpe_in_e = cls.get_mpe_in_e(instrument.accuracy_class, load_l / instrument.verification_interval_e, inspection_type)

        passed = abs(ec) <= mpe_abs + 1e-9
        deviation_pct = round((abs(ec) / mpe_abs * 100), 2) if mpe_abs > 0 else 0.0

        return WeighingPointResult(
            load_l=load_l,
            indication_i=indication_i,
            delta_l=delta_l,
            direction="DECREASING" if is_decreasing else "INCREASING",
            indication_before_rounding_p=round(p, 6),
            error_e=round(e, 6),
            corrected_error_ec=round(ec, 6),
            error_in_e=round(ec / instrument.verification_interval_e, 4),
            mpe_abs=round(mpe_abs, 6),
            mpe_in_e=mpe_in_e,
            verdict=TestVerdict.PASS if passed else TestVerdict.FAIL,
            deviation_ratio_percent=deviation_pct,
        )

    @classmethod
    def evaluate_repeatability_test(
        cls,
        instrument: InstrumentProfile,
        load_l: float,
        runs: List[RepeatabilityRunInput],
        inspection_type: InspectionType = InspectionType.INITIAL_VERIFICATION,
    ) -> RepeatabilityResult:
        if len(runs) < 3:
            raise ValueError("Repeatability test requires at least 3 runs.")

        d_or_e = instrument.actual_interval_d if instrument.actual_interval_d > 0 else instrument.verification_interval_e
        p_values = []
        evaluated_runs = []

        for idx, run in enumerate(runs):
            p = cls.calculate_turning_point_p(run.indication, run.delta_l, d_or_e)
            p_values.append(p)
            evaluated_runs.append({
                "run_number": idx + 1,
                "indication_i": run.indication,
                "delta_l": run.delta_l,
                "indication_p": round(p, 6),
            })

        max_p = max(p_values)
        min_p = min(p_values)
        delta_p = max_p - min_p

        mpe_abs = cls.get_mpe_absolute(instrument, load_l, inspection_type)
        passed = delta_p <= mpe_abs + 1e-9

        return RepeatabilityResult(
            test_load_l=load_l,
            mpe_abs=round(mpe_abs, 6),
            max_indication_p=round(max_p, 6),
            min_indication_p=round(min_p, 6),
            difference_delta_p=round(delta_p, 6),
            difference_in_e=round(delta_p / instrument.verification_interval_e, 4),
            verdict=TestVerdict.PASS if passed else TestVerdict.FAIL,
            runs=evaluated_runs,
        )

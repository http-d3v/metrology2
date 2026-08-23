import pytest
from oiml_engine import (
    OIMLR76PythonEngine,
    AccuracyClass,
    InspectionType,
    TestVerdict,
    InstrumentProfile,
    RepeatabilityRunInput,
)


@pytest.fixture
def class3_retail_scale():
    return InstrumentProfile(
        accuracy_class=AccuracyClass.CLASS_III,
        max_capacity=15.0,
        min_capacity=0.1,
        verification_interval_e=0.005,
        actual_interval_d=0.005,
        unit="kg",
        serial_number="AW-2024-88412",
        manufacturer="Avery Weigh-Tronix",
        model="FX-150-Eco",
    )


def test_scale_division_count(class3_retail_scale):
    n = OIMLR76PythonEngine.calculate_scale_intervals_n(class3_retail_scale)
    assert n == 3000.0  # 15 / 0.005 = 3000 (Valid Class III: 100 <= n <= 10000)


def test_mpe_thresholds_class3(class3_retail_scale):
    # Class III:
    # 0 <= m <= 500e (0 to 2.5kg): MPE = 0.5e = 0.0025kg
    # 500e < m <= 2000e (2.5 to 10kg): MPE = 1.0e = 0.005kg
    # 2000e < m <= 10000e (10 to 15kg): MPE = 1.5e = 0.0075kg
    assert OIMLR76PythonEngine.get_mpe_absolute(class3_retail_scale, 2.0) == 0.0025
    assert OIMLR76PythonEngine.get_mpe_absolute(class3_retail_scale, 7.5) == 0.0050
    assert OIMLR76PythonEngine.get_mpe_absolute(class3_retail_scale, 15.0) == 0.0075


def test_in_service_mpe_doubling(class3_retail_scale):
    # In-service inspection MPE is 2x initial verification MPE (Clause 3.5.2)
    mpe_initial = OIMLR76PythonEngine.get_mpe_absolute(class3_retail_scale, 5.0, InspectionType.INITIAL_VERIFICATION)
    mpe_service = OIMLR76PythonEngine.get_mpe_absolute(class3_retail_scale, 5.0, InspectionType.IN_SERVICE)
    assert mpe_service == 2.0 * mpe_initial


def test_turning_point_error_calculation(class3_retail_scale):
    # L = 5.0kg, I = 5.0kg, dL = 0.0025kg, e = 0.005kg
    # P = 5.0 + 0.5(0.005) - 0.0025 = 5.000kg -> Error E = 0.000kg
    res = OIMLR76PythonEngine.evaluate_weighing_point(
        instrument=class3_retail_scale,
        load_l=5.0,
        indication_i=5.0,
        delta_l=0.0025,
        zero_error_e0=0.0,
    )
    assert res.verdict == TestVerdict.PASS
    assert res.corrected_error_ec == 0.0


def test_out_of_tolerance_failure(class3_retail_scale):
    # L = 5.0kg, I = 5.02kg (severe drift)
    res = OIMLR76PythonEngine.evaluate_weighing_point(
        instrument=class3_retail_scale,
        load_l=5.0,
        indication_i=5.02,
        delta_l=0.0025,
        zero_error_e0=0.0,
    )
    assert res.verdict == TestVerdict.FAIL


def test_repeatability_evaluation(class3_retail_scale):
    runs = [
        RepeatabilityRunInput(indication=7.5, delta_l=0.0025),
        RepeatabilityRunInput(indication=7.5, delta_l=0.0025),
        RepeatabilityRunInput(indication=7.5, delta_l=0.0020),
    ]
    res = OIMLR76PythonEngine.evaluate_repeatability_test(class3_retail_scale, 7.5, runs)
    assert res.verdict == TestVerdict.PASS
    assert res.difference_delta_p <= res.mpe_abs

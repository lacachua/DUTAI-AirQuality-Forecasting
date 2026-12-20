import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import ForecastFilters from "../features/forecast/components/ForecastFilters.jsx";
import ForecastResult from "../features/forecast/components/ForecastResult.jsx";
import PM25HistoryChart from "../features/forecast/components/PM25HistoryChart.jsx";
import {
  fetchHistory,
  fetchLocations,
  fetchPrediction,
} from "../features/forecast/forecastApi.js";
import {
  DEFAULT_LOCATION_ID,
  DEFAULT_REFERENCE_UTC,
  addHoursUtc,
  findRecordAtTimestamp,
  formatLocationShort,
  getLocalDateAndTimeParts,
  getLocalGridOptionsForDate,
  isOnThreeHourUtcGrid,
  isValidUtcDateString,
  normalizeHistoryRecords,
} from "../features/forecast/forecastUtils.js";
import "../features/forecast/forecast.css";

function isAbortError(err) {
  return Boolean(err && err.name === "AbortError");
}

export default function Forecast() {
  const [locations, setLocations] = useState([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState(null);

  // User picks local city date/time; utcIso holds the exact 3-hour UTC grid timestamp.
  const [draftFilters, setDraftFilters] = useState({
    locationId: DEFAULT_LOCATION_ID,
    localDate: "2025-01-01",
    utcIso: DEFAULT_REFERENCE_UTC,
  });
  const [validationErrors, setValidationErrors] = useState({});

  const [submittedRequest, setSubmittedRequest] = useState(null);

  const [historyState, setHistoryState] = useState({
    loading: false,
    error: null,
    records: [],
    total: 0,
  });

  const [predictionState, setPredictionState] = useState({
    loading: false,
    error: null,
    data: null,
  });

  const [referenceState, setReferenceState] = useState({
    loading: false,
    error: null,
    record: null,
  });

  const locationsAbortRef = useRef(null);
  const historyAbortRef = useRef(null);
  const predictAbortRef = useRef(null);
  const referenceAbortRef = useRef(null);

  const historyReqIdRef = useRef(0);
  const predictReqIdRef = useRef(0);
  const referenceReqIdRef = useRef(0);
  const hasAutoSubmittedRef = useRef(false);

  const draftLocation = useMemo(
    () =>
      locations.find((item) => item.location_id === draftFilters.locationId) ||
      null,
    [locations, draftFilters.locationId],
  );

  const timeOptions = useMemo(
    () =>
      getLocalGridOptionsForDate(
        draftFilters.localDate,
        draftLocation?.timezone || "Asia/Ho_Chi_Minh",
      ),
    [draftFilters.localDate, draftLocation?.timezone],
  );

  const runHistoryFetch = useCallback((locationId, timestampUtc) => {
    if (historyAbortRef.current) historyAbortRef.current.abort();
    const controller = new AbortController();
    historyAbortRef.current = controller;
    const reqId = ++historyReqIdRef.current;

    setHistoryState({
      loading: true,
      error: null,
      records: [],
      total: 0,
    });

    fetchHistory(
      { locationId, end: timestampUtc, limit: 1000, offset: 0 },
      { signal: controller.signal },
    )
      .then((payload) => {
        if (reqId !== historyReqIdRef.current) return;
        const records = normalizeHistoryRecords(payload?.records, timestampUtc);
        setHistoryState({
          loading: false,
          error: null,
          records,
          total: typeof payload?.total === "number" ? payload.total : records.length,
        });
      })
      .catch((err) => {
        if (isAbortError(err) || reqId !== historyReqIdRef.current) return;
        setHistoryState({
          loading: false,
          error: err.message || "Không thể tải dữ liệu lịch sử.",
          records: [],
          total: 0,
        });
      });
  }, []);

  const runPredictionFetch = useCallback((locationId, timestampUtc) => {
    if (predictAbortRef.current) predictAbortRef.current.abort();
    const controller = new AbortController();
    predictAbortRef.current = controller;
    const reqId = ++predictReqIdRef.current;

    setPredictionState({
      loading: true,
      error: null,
      data: null,
    });

    fetchPrediction(
      { locationId, timestampUtc },
      { signal: controller.signal },
    )
      .then((payload) => {
        if (reqId !== predictReqIdRef.current) return;
        setPredictionState({
          loading: false,
          error: null,
          data: payload,
        });
      })
      .catch((err) => {
        if (isAbortError(err) || reqId !== predictReqIdRef.current) return;
        setPredictionState({
          loading: false,
          error: err.message || "Không thể thực hiện dự báo.",
          data: null,
        });
      });
  }, []);

  const runReferenceFetch = useCallback((locationId, targetTimestampUtc) => {
    if (referenceAbortRef.current) referenceAbortRef.current.abort();
    const controller = new AbortController();
    referenceAbortRef.current = controller;
    const reqId = ++referenceReqIdRef.current;

    if (!targetTimestampUtc) {
      setReferenceState({ loading: false, error: null, record: null });
      return;
    }

    setReferenceState({
      loading: true,
      error: null,
      record: null,
    });

    fetchHistory(
      {
        locationId,
        start: targetTimestampUtc,
        end: targetTimestampUtc,
        limit: 1,
        offset: 0,
      },
      { signal: controller.signal },
    )
      .then((payload) => {
        if (reqId !== referenceReqIdRef.current) return;
        const exact = findRecordAtTimestamp(payload?.records, targetTimestampUtc);
        setReferenceState({
          loading: false,
          error: null,
          record: exact,
        });
      })
      .catch((err) => {
        if (isAbortError(err) || reqId !== referenceReqIdRef.current) return;
        setReferenceState({
          loading: false,
          error: err.message || "Không thể tải dữ liệu tham chiếu.",
          record: null,
        });
      });
  }, []);

  const executeForecast = useCallback(
    (locationId, timestampUtc) => {
      const targetTimestampUtc = addHoursUtc(timestampUtc, 24);
      setSubmittedRequest({ locationId, timestampUtc, targetTimestampUtc });
      runHistoryFetch(locationId, timestampUtc);
      runPredictionFetch(locationId, timestampUtc);
      runReferenceFetch(locationId, targetTimestampUtc);
    },
    [runHistoryFetch, runPredictionFetch, runReferenceFetch],
  );

  const loadLocations = useCallback(() => {
    if (locationsAbortRef.current) locationsAbortRef.current.abort();
    const controller = new AbortController();
    locationsAbortRef.current = controller;

    setLocationsLoading(true);
    setLocationsError(null);

    fetchLocations({ signal: controller.signal })
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setLocations(list);
        setLocationsLoading(false);

        if (list.length === 0) {
          setLocationsError("Danh sách thành phố hiện đang trống.");
          return;
        }

        const defaultLocation =
          list.find((item) => item.location_id === DEFAULT_LOCATION_ID) ||
          list[0];
        const initialLocal = getLocalDateAndTimeParts(
          DEFAULT_REFERENCE_UTC,
          defaultLocation.timezone,
        );

        setDraftFilters({
          locationId: defaultLocation.location_id,
          localDate: initialLocal.date,
          utcIso: DEFAULT_REFERENCE_UTC,
        });

        if (!hasAutoSubmittedRef.current) {
          hasAutoSubmittedRef.current = true;
          executeForecast(defaultLocation.location_id, DEFAULT_REFERENCE_UTC);
        }
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        setLocationsLoading(false);
        setLocationsError(err.message || "Không thể tải danh sách thành phố.");
      });
  }, [executeForecast]);

  useEffect(() => {
    loadLocations();
    return () => {
      if (locationsAbortRef.current) locationsAbortRef.current.abort();
      if (historyAbortRef.current) historyAbortRef.current.abort();
      if (predictAbortRef.current) predictAbortRef.current.abort();
      if (referenceAbortRef.current) referenceAbortRef.current.abort();
    };
  }, [loadLocations]);

  const clearFieldError = (field) => {
    setValidationErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Preserve exact UTC instant when switching city, updating local date/time.
  const handleLocationChange = (newLocationId) => {
    const newLoc = locations.find((item) => item.location_id === newLocationId);
    setDraftFilters((prev) => {
      if (!newLoc || !prev.utcIso) {
        return { ...prev, locationId: newLocationId };
      }
      const converted = getLocalDateAndTimeParts(prev.utcIso, newLoc.timezone);
      return {
        locationId: newLocationId,
        localDate: converted.date || prev.localDate,
        utcIso: prev.utcIso,
      };
    });
    clearFieldError("locationId");
    clearFieldError("date");
    clearFieldError("time");
  };

  // Recompute valid 3-hour UTC slots for new local date, preserving closest hour.
  const handleDateChange = (newLocalDate) => {
    const tz = draftLocation?.timezone || "UTC";
    setDraftFilters((prev) => {
      if (!isValidUtcDateString(newLocalDate)) {
        return { ...prev, localDate: newLocalDate, utcIso: "" };
      }
      const nextOptions = getLocalGridOptionsForDate(newLocalDate, tz);
      if (nextOptions.length === 0) {
        return { ...prev, localDate: newLocalDate, utcIso: "" };
      }
      const prevLocalTime = prev.utcIso
        ? getLocalDateAndTimeParts(prev.utcIso, tz).time
        : "";
      const exactMatch = nextOptions.find(
        (opt) => opt.localTime === prevLocalTime,
      );
      if (exactMatch) {
        return {
          ...prev,
          localDate: newLocalDate,
          utcIso: exactMatch.utcIso,
        };
      }
      const prevMinutes = prevLocalTime
        ? Number(prevLocalTime.slice(0, 2)) * 60 + Number(prevLocalTime.slice(3, 5))
        : 0;
      const closest = nextOptions.reduce((best, opt) => {
        const mins =
          Number(opt.localTime.slice(0, 2)) * 60 +
          Number(opt.localTime.slice(3, 5));
        const bestMins =
          Number(best.localTime.slice(0, 2)) * 60 +
          Number(best.localTime.slice(3, 5));
        return Math.abs(mins - prevMinutes) < Math.abs(bestMins - prevMinutes)
          ? opt
          : best;
      }, nextOptions[0]);
      return {
        ...prev,
        localDate: newLocalDate,
        utcIso: closest.utcIso,
      };
    });
    clearFieldError("date");
    clearFieldError("time");
  };

  const handleUtcChange = (newUtcIso) => {
    setDraftFilters((prev) => ({ ...prev, utcIso: newUtcIso }));
    clearFieldError("time");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const errors = {};
    const validLocIds = new Set(locations.map((item) => item.location_id));

    if (!draftFilters.locationId || !validLocIds.has(draftFilters.locationId)) {
      errors.locationId = "Vui lòng chọn thành phố hợp lệ.";
    }
    if (!draftFilters.localDate || !isValidUtcDateString(draftFilters.localDate)) {
      errors.date = "Vui lòng chọn ngày hợp lệ.";
    }
    if (!draftFilters.utcIso || !isOnThreeHourUtcGrid(draftFilters.utcIso)) {
      errors.time = "Vui lòng chọn mốc giờ hợp lệ.";
    }

    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) return;

    executeForecast(draftFilters.locationId, draftFilters.utcIso);
  };

  const hasPendingChanges = Boolean(
    submittedRequest &&
      draftFilters.utcIso &&
      (draftFilters.locationId !== submittedRequest.locationId ||
        draftFilters.utcIso !== submittedRequest.timestampUtc),
  );

  const submittedLocation = useMemo(
    () =>
      locations.find((item) => item.location_id === submittedRequest?.locationId) ||
      null,
    [locations, submittedRequest],
  );

  const observationAtT = useMemo(
    () =>
      findRecordAtTimestamp(
        historyState.records,
        submittedRequest?.timestampUtc,
      ),
    [historyState.records, submittedRequest],
  );

  const isSubmitting =
    historyState.loading || predictionState.loading || referenceState.loading;

  const displayedCityName = formatLocationShort(submittedLocation || draftLocation);

  return (
    <div className="forecast-page">
      <header className="fc-page-header">
        <div className="fc-city-block">
          <div className="fc-city-row">
            <svg
              className="fc-city-pin"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.8" />
            </svg>
            <h1 className="fc-city-title">
              {displayedCityName || "Dự báo không khí"}
            </h1>
          </div>
          <p className="fc-city-subtitle">
            Chất lượng không khí PM2.5 và dự báo cho 24 giờ tiếp theo
          </p>
        </div>
        <span className="fc-sim-label">
          <span className="fc-sim-dot" aria-hidden="true" />
          Dữ liệu mô phỏng
        </span>
      </header>

      <ForecastFilters
        locations={locations}
        locationsLoading={locationsLoading}
        locationsError={locationsError}
        filters={draftFilters}
        timeOptions={timeOptions}
        selectedUtcIso={draftFilters.utcIso}
        submittedCityName={formatLocationShort(submittedLocation)}
        submittedTimestampUtc={submittedRequest?.timestampUtc || null}
        submittedTimezone={submittedLocation?.timezone || null}
        validationErrors={validationErrors}
        isSubmitting={isSubmitting}
        hasPendingChanges={hasPendingChanges}
        onLocationChange={handleLocationChange}
        onDateChange={handleDateChange}
        onUtcChange={handleUtcChange}
        onSubmit={handleSubmit}
        onRetryLocations={loadLocations}
      />

      <ForecastResult
        locationTimezone={submittedLocation?.timezone || null}
        referenceTimestampUtc={submittedRequest?.timestampUtc || null}
        targetTimestampUtc={submittedRequest?.targetTimestampUtc || null}
        observationAtT={observationAtT}
        historyCount={historyState.records.length}
        historyLoading={historyState.loading}
        historyError={historyState.error}
        prediction={predictionState.data}
        predictionLoading={predictionState.loading}
        predictionError={predictionState.error}
        referenceRecord={referenceState.record}
        referenceLoading={referenceState.loading}
        referenceError={referenceState.error}
        onRetryHistory={() => {
          if (submittedRequest) {
            runHistoryFetch(
              submittedRequest.locationId,
              submittedRequest.timestampUtc,
            );
          }
        }}
        onRetryPrediction={() => {
          if (submittedRequest) {
            runPredictionFetch(
              submittedRequest.locationId,
              submittedRequest.timestampUtc,
            );
          }
        }}
        onRetryReference={() => {
          if (submittedRequest) {
            runReferenceFetch(
              submittedRequest.locationId,
              submittedRequest.targetTimestampUtc,
            );
          }
        }}
      />

      <PM25HistoryChart
        records={historyState.records}
        totalRecords={historyState.total}
        referenceTimestampUtc={submittedRequest?.timestampUtc || null}
        locationTimezone={submittedLocation?.timezone || null}
        loading={historyState.loading}
        error={historyState.error}
        onRetry={() => {
          if (submittedRequest) {
            runHistoryFetch(
              submittedRequest.locationId,
              submittedRequest.timestampUtc,
            );
          }
        }}
      />
    </div>
  );
}

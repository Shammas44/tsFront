import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewInit,
  NgZone, // Import NgZone
} from '@angular/core';
import {
  createChart,
  IChartApi,
  LineStyle,
  ColorType,
  CandlestickSeries,
  createSeriesMarkers,
  UTCTimestamp,
  ISeriesMarkersPluginApi,
  ISeriesApi,
  HistogramSeries,
  AreaSeries,
} from 'lightweight-charts';
import { TerminalService } from '../../services/terminal.service';
import { Observable, Subscription } from 'rxjs';
import {
  MonitoringService,
  SFIXBase, // Keep SFIXBase as the union type
  SFIXCandle,
  SFIXCOrder,
} from '../../services/monitoring.service';
import { Command, CommandService } from '../../services/command.service';

// Define a type for your candlestick data (OHLC)
export interface CandleData {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}
export interface VolumeData {
  time: UTCTimestamp;
  value: number;
  color: string;
}

export interface EquityData {
  time: UTCTimestamp;
  value: number;
}

// Define a type for your decision markers
export interface DecisionMarker {
  time: UTCTimestamp;
  position: 'aboveBar' | 'belowBar'; // Where to place the marker relative to the candle
  shape: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
  color: string;
  text: string;
  id?: string; // Optional unique ID for updates/removals
}

// Define a constant for the batch size
const CHART_UPDATE_BATCH_SIZE = 50; // Adjust this value based on performance testing

@Component({
  selector: 'app-chart',
  standalone: true,
  imports: [], // Ensure all necessary Angular modules are imported here if needed
  templateUrl: './chart.component.html',
  styleUrl: './chart.component.scss',
})
export class ChartComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('chartContainer') chartContainer!: ElementRef;
  @ViewChild('toolTip') toolTip!: ElementRef;
  private _subscriptions: Subscription = new Subscription();
  private _markers?: ISeriesMarkersPluginApi<any>;
  private _reset: boolean = false;
  private _chart!: IChartApi;
  private _candleSeries!: ISeriesApi<'Candlestick', any>;
  private _candleData: CandleData[] = []; // Local copy for calculations
  private _volumeSeries!: ISeriesApi<'Histogram', any>;
  private _volumeData: VolumeData[] = []; // Local copy for calculations
  private _equitySeries!: ISeriesApi<'Area', any>;
  private _equityData: EquityData[] = []; // Local copy for calculations
  private _resizeObserver: ResizeObserver | undefined;
  private _decisionMarkers: DecisionMarker[] = []; // Local copy for markers
  // private _lastUpdateTime?: UTCTimestamp; // No longer strictly needed with buffering
  private _marketPosition: number = 0;
  private _initialCash: number = 1000;

  // Buffering variables
  private dataBuffer: SFIXBase[] = []; // Buffer to store incoming data
  private isRenderingScheduled = false; // Flag to prevent multiple rAF calls
  private _updateDelayMs: number = 100; // New: Delay between update batches in milliseconds

  constructor(
    private _terminal: TerminalService,
    private _monitoring: MonitoringService,
    public command: CommandService,
    private ngZone: NgZone // Inject NgZone
  ) {}

  clear() {
    //#region
    // Clear local data arrays
    this._candleData = [];
    this._volumeData = [];
    this._equityData = [];
    this._decisionMarkers = [];
    this._marketPosition = 0;
    this._reset = true; // Flag to fit content after reset

    // Clear chart series data visually
    this._candleSeries.setData([]);
    this._volumeSeries.setData([]);
    this._equitySeries.setData([]);
    this._markers?.setMarkers([]); // Clear markers on chart
    //#endregion
  }

  ngOnInit(): void {
    //#region
    // Middleware to reset chart data on 'restart' command
    this.command.registerMiddleware(
      'start',
      (command: Command, next: () => Observable<boolean>) => {
        this.clear();
        return next(); // Allow the 'restart' command to proceed
      }
    );

    // Subscribe to monitoring service for all incoming messages
    this._subscriptions.add(
      this._monitoring.parsedMessages$.subscribe((message) => {
        if (message == null) return;

        // Add every incoming data point to the buffer
        this.dataBuffer.push(message);

        // Schedule a rendering update if one isn't already scheduled
        if (!this.isRenderingScheduled) {
          this.isRenderingScheduled = true;
          // Run rendering outside Angular's zone for performance
          this.ngZone.runOutsideAngular(() => {
            requestAnimationFrame(() => {
              this.renderBufferedData();
            });
          });
        }
      })
    );
    //#endregion
  }

  ngAfterViewInit(): void {
    //#region
    this._initializeChart();
    // No call to _updateChartData() here, as renderBufferedData will handle updates
    this._setupResizeObserver();
    //#endregion
  }

  ngOnDestroy(): void {
    //#region
    this._subscriptions.unsubscribe();
    if (this._chart) {
      this._chart.remove();
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }
    // Reset rendering flag
    this.isRenderingScheduled = false;
    //#endregion
  }

  private _initializeChart(): void {
    //#region
    if (!this.chartContainer) {
      console.error('Chart container not found.');
      return;
    }

    this._chart = createChart(this.chartContainer.nativeElement, {
      width: this.chartContainer.nativeElement.clientWidth,
      height: this.chartContainer.nativeElement.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: '#1a1a1a' },
        textColor: '#D1D4DC',
        panes: {
          separatorColor: '#f22c3d',
          separatorHoverColor: 'rgba(255, 0, 0, 0.1)',
          enableResize: false,
        },
      },
      grid: {
        vertLines: {
          color: '#333',
          style: LineStyle.Solid,
        },
        horzLines: {
          color: '#333',
          style: LineStyle.Solid,
        },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderVisible: false,
      },
      rightPriceScale: {
        borderVisible: false,
      },
      crosshair: {
        mode: 0, // Normal crosshair
      },
    });

    this._chart.subscribeCrosshairMove((param) => {
      const toolTip = this.toolTip.nativeElement;
      if (!param.point || !param.time || param.seriesData.size === 0) {
        toolTip.style.display = 'none';
        return;
      }

      const data = param.seriesData.get(this._candleSeries);
      const price = (data as any)?.close ?? (data as any)?.value;

      if (price === undefined) {
        toolTip.style.display = 'none';
        return;
      }

      const newX = param.point.x;
      const newY = param.point.y;

      toolTip.innerHTML = `<div>Price: ${price.toFixed(2)}</div>`;
      toolTip.style.left = newX + 'px';
      toolTip.style.top = newY + 'px';
      toolTip.style.display = 'block';
    });

    // === CANDLE SERIES
    this._candleSeries = this._chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });
    this._candleSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.1,
        bottom: 0.4,
      },
    });
    this._candleSeries.setData([]); // Initialize with empty data

    // === VOLUME SERIES
    this._volumeSeries = this._chart.addSeries(HistogramSeries, {
      color: '#26a69a',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: '', // set as an overlay by setting a blank priceScaleId
    });
    this._volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.8,
        bottom: 0,
      },
    });
    this._volumeSeries.setData([]); // Initialize with empty data

    // === EQUITY SERIES
    this._equitySeries = this._chart.addSeries(
      AreaSeries,
      {
        topColor: '#2962FF',
        bottomColor: 'rgba(41, 98, 255, 0.28)',
        lineColor: '#2962FF',
        lineWidth: 2,
      },
      1
    );
    this._equitySeries.setData([]); // Initialize with empty data

    // === MARKERS
    this._markers = createSeriesMarkers(this._candleSeries, []);
    this._chart.timeScale().fitContent();
    //#endregion
  }

  /**
   * This function is called by requestAnimationFrame to draw the buffered data.
   * It processes all accumulated data in the buffer and updates the chart.
   */
  private renderBufferedData(): void {
//#region
    // Reset the flag for the current frame's rendering
    this.isRenderingScheduled = false; // Set to false when this rAF callback starts

    if (this.dataBuffer.length === 0) {
      return; // Nothing to render
    }

    // Process a batch of data, not necessarily all of it
    const batchSize = Math.min(this.dataBuffer.length, CHART_UPDATE_BATCH_SIZE);
    // Use splice to remove processed items from the buffer
    const dataToProcess = this.dataBuffer.splice(0, batchSize);

    let lastCandleTime: UTCTimestamp | undefined;

    dataToProcess.forEach((message) => {
      // Determine the timestamp for the message
      const time = getTimestampFromDateTime(message as SFIXCandle); // Assuming SFIXCandle has Date/Time format

      if (message['Message type'] == 'O') {
        // Handle Order message
        const m = message as SFIXCOrder;
        const op = m.Side == 'BUY' ? 1 : -1;
        this._marketPosition += m['Quantity'] * op;

        // Add decision marker
        switch (m.Side) {
          case 'BUY':
            this._decisionMarkers.push({
              time,
              position: 'aboveBar',
              shape: 'arrowUp',
              color: 'green',
              text: m.Side,
            });
            break;
          case 'SELL':
            this._decisionMarkers.push({
              time,
              position: 'belowBar',
              shape: 'arrowDown',
              color: 'red',
              text: m.Side,
            });
            break;
        }
      } else if (message['Message type'] == 'C') {
        // Handle Candle message
        const m = message as SFIXCandle;
        lastCandleTime = time; // Keep track of the last candle time for equity update

        // Update Candle Series
        const newCandle: CandleData = {
          time,
          open: m.Open,
          high: m.High,
          low: m.Low,
          close: m.Close,
        };
        this._candleSeries.update(newCandle);
        this._candleData.push(newCandle); // Keep local copy for equity calculation

        // Update Volume Series
        const lastVolume = this._volumeData.at?.(-1)?.value ?? 0;
        const color = m['Total volume'] >= lastVolume ? '#26a69a' : '#ef5350';
        const newVolume: VolumeData = { time, value: m['Total volume'], color };
        this._volumeSeries.update(newVolume);
        this._volumeData.push(newVolume); // Keep local copy

        // Update Equity Series
        // For PnL calculation, use the close of the *previous* candle from local _candleData
        // If no previous candle, use the current candle's open as a starting point.
        const lastPrice =
          this._candleData.length > 1
            ? this._candleData[this._candleData.length - 2].close
            : m['Open'];
        const lastEquity =
          this._equityData.at?.(-1)?.value ?? this._initialCash;
        const pnl = (m['Close'] - lastPrice) * this._marketPosition;
        const newEquity: EquityData = { time, value: lastEquity + pnl };
        this._equitySeries.update(newEquity);
        this._equityData.push(newEquity); // Keep local copy
      }
    });

    // Update markers once per frame after processing all buffered messages
    this._markers?.setMarkers(this._decisionMarkers);

    // Fit content to view if it's a restart or initial load
    if (this._reset && lastCandleTime) {
      this._chart.timeScale().fitContent();
      this._reset = false;
    }
    console.log(`Chart rendered ${dataToProcess.length} new messages.`);

    // If there's still data in the buffer, schedule another render for the next frame
    if (this.dataBuffer.length > 0) {
      this.isRenderingScheduled = true; // Set to true *before* scheduling the next render
      this.ngZone.runOutsideAngular(() => {
        // Introduce a small delay before scheduling the next requestAnimationFrame
        setTimeout(() => {
          requestAnimationFrame(() => {
            this.renderBufferedData();
          });
        }, this._updateDelayMs); // Use the new delay property
      });
    }
//#endregion
  }

  private _setupResizeObserver(): void {
//#region
    this._resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === this.chartContainer.nativeElement) {
          const { width, height } = entry.contentRect;
          this._chart.resize(width, height);
        }
      }
    });
    this._resizeObserver.observe(this.chartContainer.nativeElement);
//#endregion
  }
}

function getTimestampFromDateTime(data: {
  Date: string;
  Time: string;
}): UTCTimestamp {
//#region
  const dateTimeString = `${data['Date']}T${data['Time']}`;
  const date = new Date(dateTimeString);
  return Math.floor(date.getTime() / 1000) as UTCTimestamp;
//#endregion
}

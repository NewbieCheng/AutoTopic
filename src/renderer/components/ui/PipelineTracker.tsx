// @ts-nocheck
import React from 'react';
import { WORKFLOW_STEPS } from '../../lib/constants';
import { Icon } from './Icon';

export const PipelineTracker = ({ steps, currentStep, status, errorMsg, onRetry, isDark = false }) => {
  return (
    <div className="w-full py-5 sm:py-6">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-8 sm:mb-10">
        <h3 className={`text-base font-medium tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>Aiden 任务流水线</h3>
        <span className={`text-xs px-3 py-1 rounded-full font-medium tracking-wide ${isDark ? 'bg-white/10 text-zinc-200' : 'bg-zinc-100 text-zinc-600'}`}>
          {status === 'running' ? '后台处理中...' : status === 'fail' ? '任务中断' : '已完成'}
        </span>
      </div>

      {/* 优化后的动态网格布局，彻底解决文字重叠挤在一起的问题 */}
      <div className="pipeline-steps relative grid grid-cols-4 sm:grid-cols-7 items-start gap-y-5 w-full pt-2 pb-4 px-1 md:px-2">
        <div className={`hidden sm:block absolute left-[7%] right-[7%] top-6 h-[2px] z-0 ${isDark ? 'bg-white/10' : 'bg-zinc-100'}`}></div>
        <div 
          className="hidden sm:block absolute left-[7%] top-6 h-[2px] bg-blue-600 z-0 transition-all duration-500 ease-in-out"
          style={{ width: `calc(${(Math.min(currentStep, steps.length - 1) / (steps.length - 1)) * 100}% - 14%)` }}
        ></div>

        {steps.map((step, index) => {
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;
          const isFailed = isCurrent && status === 'fail';
          
          let circleStyle = `w-8 h-8 rounded-full flex items-center justify-center z-10 border-2 transition-colors duration-300 mx-auto ${isDark ? 'bg-zinc-950' : 'bg-white'} `;
          let icon = null;

          if (isCompleted) {
            circleStyle += "border-blue-600 text-blue-600";
            icon = <Icon name="check" className="w-4 h-4" />;
          } else if (isFailed) {
            circleStyle += isDark ? "border-red-400 text-red-300 bg-red-950/30" : "border-red-500 text-red-500 bg-red-50";
            icon = <Icon name="alert" className="w-4 h-4" />;
          } else if (isCurrent) {
            circleStyle += isDark ? "border-emerald-400 text-emerald-300" : "border-zinc-900 text-zinc-900";
            icon = <Icon name="loader" className="w-4 h-4" animate />;
          } else {
            circleStyle += isDark ? "border-white/15 text-zinc-500" : "border-zinc-200 text-zinc-400";
            icon = <span className="text-xs font-medium">{index + 1}</span>;
          }

          return (
            <div key={index} className="flex flex-col relative z-10 flex-1 px-0.5">
              <div className={circleStyle}>{icon}</div>
              <div className="mt-2.5 w-full text-center">
                <span className={`text-[10px] md:text-[11px] font-medium tracking-wide leading-tight block break-words ${isCurrent ? (isFailed ? 'text-red-500' : isDark ? 'text-zinc-100' : 'text-zinc-900') : (isCompleted ? isDark ? 'text-zinc-200' : 'text-zinc-700' : isDark ? 'text-zinc-500' : 'text-zinc-400')}`}>
                  {step}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {status === 'fail' && (
        <div className={`mt-10 sm:mt-14 border rounded-lg p-4 flex flex-wrap items-start gap-4 ${isDark ? 'border-red-400/20 bg-red-950/20' : 'border-red-200 bg-red-50/50'}`}>
          <div className="mt-0.5 text-red-500"><Icon name="alert" className="w-5 h-5"/></div>
          <div className="flex-1">
            <h4 className={`text-sm font-semibold ${isDark ? 'text-red-200' : 'text-red-900'}`}>节点中止：{WORKFLOW_STEPS[currentStep]} 发生异常</h4>
            <p className={`text-sm mt-1 leading-relaxed ${isDark ? 'text-red-300/80' : 'text-red-700'}`}>{errorMsg || "API 调用超时，请检查网络或配置。"}</p>
          </div>
          <button onClick={onRetry} className={`px-4 py-2 border text-sm font-medium rounded-md flex items-center gap-2 transition-colors ${isDark ? 'bg-white/5 border-red-400/20 hover:bg-white/10 text-red-200' : 'bg-white border-red-200 hover:bg-red-50 text-red-700'}`}>
            <Icon name="refresh" className="w-4 h-4" /> 重新执行
          </button>
        </div>
      )}
    </div>
  );
};

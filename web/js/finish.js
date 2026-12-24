// 첫 칠하기 전에 저장해 둔 마감과 움직임 설정을 입힌다. 깜빡임을 막으려고 모듈이 아닌 일반 스크립트로 둔다.
document.documentElement.classList.add('js');
try {
  const saved = localStorage.getItem('finish');
  if (['black', 'gold', 'white'].includes(saved)) document.documentElement.dataset.finish = saved;
  if (localStorage.getItem('motion') === 'off') document.documentElement.dataset.motion = 'off';
} catch { /* 저장소를 못 쓰는 환경에서는 기본 마감으로 둔다 */ }

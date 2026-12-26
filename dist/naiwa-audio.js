import {chuckles} from './naiwa-motion.js';

// A short rising and falling "ha" vowel, voiced by two formants. The game's
// existing audio bus owns mute, volume and foreground/background policy.
export function playChuckle(ctx,bus){
  const start=ctx.currentTime;
  const voice=ctx.createGain();
  voice.gain.value=.34;
  voice.connect(bus);
  const filters=[820,1280].map(frequency=>{
    const node=ctx.createBiquadFilter();
    node.type='bandpass';node.frequency.value=frequency;node.Q.value=3;
    node.connect(voice);
    return node;
  });
  const pitches=[304,351,322,286,267];
  chuckles.forEach((peak,i)=>{
    const t=start+peak-.035,d=i===chuckles.length-1?.23:.17;
    const glottis=ctx.createOscillator(),volume=ctx.createGain();
    glottis.type='sawtooth';
    glottis.frequency.setValueAtTime(pitches[i]*.79,t);
    glottis.frequency.exponentialRampToValueAtTime(pitches[i],t+.04);
    glottis.frequency.exponentialRampToValueAtTime(pitches[i]*.68,t+d);
    volume.gain.setValueAtTime(0,t);
    volume.gain.linearRampToValueAtTime(.31-.032*i,t+.035);
    volume.gain.exponentialRampToValueAtTime(.001,t+d);
    glottis.connect(volume);
    filters.forEach(filter=>volume.connect(filter));
    glottis.onended=()=>{
      glottis.disconnect();volume.disconnect();
      if(i===chuckles.length-1){filters.forEach(node=>node.disconnect());voice.disconnect();}
    };
    glottis.start(t);glottis.stop(t+d+.01);
  });
}

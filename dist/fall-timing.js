// All times are in milliseconds. A slow frame may span both the roll and
// departure. Only the part after departure can count toward the next climb.
export function sampleFallTiming({phase,due,now,frameStart,autoAscend,pet}){
  const landed=phase==='rolling'&&now>=due;
  const leave=autoAscend&&(landed||phase==='waiting');
  // Changing auto-ascend outside the frame loop or after a manual wait starts
  // a fresh departure. Time spent waiting for the player is never credited.
  const departure=landed&&frameStart!==undefined?due:now;
  const until=leave?departure+(pet?600:2500):due;
  const finished=(leave||phase==='departing')&&now>=until;
  const activeFrom=finished?Math.max(frameStart??now,until):now;
  return {landed,leave,until,finished,activeFrom};
}

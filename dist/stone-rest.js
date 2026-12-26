import {STONE,soleProfile} from './push-motion.js';
import {BACKSTOP} from './combat-motion.js';

// In the local frame of the incline the top lip must touch the ball exactly
// at maximum recoil. The chock stays planted when the stone leaves it.
export function lipAt(dy){
  const h=12;
  const chord=Math.sqrt(STONE.radius**2-(STONE.y+dy+h)**2);
  return {x:STONE.x+BACKSTOP-chord,y:-h};
}
export function createStoneRest(before){
  const rock=document.createElementNS('http://www.w3.org/2000/svg','g');
  rock.id='stone-rest';rock.style.display='none';
  rock.setAttribute('aria-hidden','true');rock.setAttribute('pointer-events','none');
  rock.innerHTML=`
    <ellipse cx="-4" cy="12.5" rx="21" ry="2.5" fill="#141113" opacity=".68"/>
    <path d="M-21 11 -15 6 -12 2 -4 -1 0 0 4 7 10 12 2 13 -15 13Z" fill="#5c4743" stroke="#302731" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M-21 11 -12 2 -4 -1 0 0 -7 4 -10 10Z" fill="#bb854e"/>
    <path d="M-12 2 -4 -1 0 0 -6 2 -7 4 -17 8Z" fill="#ffe2a3"/>
    <path d="M0 0 4 7 10 12 -2 10 -5 6Z" fill="#865435"/>
    <path d="M-20 12 -10 9 -6 11 -3 7 -2 10 8 13 -14 14Z" fill="#332d32"/>
    <path d="M-4 1 -9 7 -5 5M-22 10 -20 8 -18 10 M10 11 14 9 16 12" fill="#dea460"/>
    <g opacity="0" fill="#ffdc82"><path d="M-4 -1 -13 -12 -3 -5ZM-2 -4 -5 -14 0 -6ZM-8 -2 -19 -5 -13 -5Z"/>
      <path d="M0 -7 1 -1 7 0 1 1 0 6 -1 1 -7 0 -1 -1Z" fill="#fff8cb"/></g>`;
  before.before(rock);
  let lastPose,lastContact=false;
  return (visible,theme,pose,dx,reduced)=>{
    if(!visible||!pose){
      if(lastPose){rock.style.display='none';lastPose=null;}
      return;
    }
    if(lastPose!==pose){
      const ground=soleProfile(theme,pose);
      const dy=Math.max(-2,Math.min(2,ground(STONE.x+BACKSTOP,0,0).offset-ground(STONE.x,0,0).offset));
      const p=lipAt(dy);
      rock.setAttribute('transform',`translate(${p.x} ${p.y})`);
      rock.style.display='';lastPose=pose;
    }
    const contact=!reduced&&dx<BACKSTOP+.55;
    if(lastContact!==contact){
      rock.lastElementChild.setAttribute('opacity',contact?'1':'0');
      lastContact=contact;
    }
  };
}

/* Source-space cutout rig for the first pose in the unmodified PNG atlases.
 * Draw back leg, front leg, then body so the skirt conceals the hip seams.
 * The atlas is never rewritten: these paths are runtime texture windows.
 * Extra overlap around knees/ankles avoids hairline transparent seams when rotated.
 */
export const SKIN_RIGS=Object.freeze({
  'deepseek-whale':{
    width:2172,height:724,cellWidth:543,cellHeight:724,
    hand:[518,329],groundY:642,contact:[-15,-55],scale:53/313,
    // The visible elbow and forearm are drawn over the separate shoulder cap.
    arm:{
      palm:[519,330],palmTilt:7,wrist:[476,351],
      shoulder:[350,347],farShoulder:[382,334],lengths:[11.6,12.5],farLengths:[13.5,14.7],
      palmPath:'M474 337L480 319L490 286L505 281L516 290L529 318L522 359L504 379L480 373Z',
      fabric:['#3f4677','#303964','#20294e'],ink:'#1a2142',accent:'#8594c7',cuff:'#fbf6f1'
    },
    bodyPath:'M0 0H543V266L469 269L453 309L427 327L387 329L374 381L370 389L411 437H543V531H409Q407 545 386 550Q375 560 362 561Q352 569 338 570Q326 578 313 576Q305 581 292 576Q280 580 268 575Q255 580 242 575Q230 575 222 566Q208 571 193 563Q180 560 173 549Q156 545 147 531Q134 528 130 515L125 506H0Z',
    legs:[
      {
        id:'back',hip:[244,500],knee:[122,553],ankle:[93,609],toe:[111,638],heel:[76,637],
        upperPath:'M132 507L159 513L187 546L146 569L119 580L96 552Z',
        lowerPath:'M96 545L137 567L117 597L115 616L78 614L72 580Z',
        footPath:'M80 560L102 580L116 600L113 617L122 627Q130 649 104 649H75Q60 644 57 626L51 597Q46 574 80 560Z',
        fill:'#d6ad96',shadow:'#63708f',bridgeWidth:19,
      },
      {
        id:'front',hip:[282,502],knee:[353,570],ankle:[341,614],toe:[402,637],heel:[310,636],
        upperPath:'M334 548L390 538L380 564L372 583L340 588L323 570Z',
        lowerPath:'M325 560L379 570L365 604L365 623L320 623L310 605Z',
        footPath:'M319 591L349 601Q358 584 370 594L386 603L411 612Q423 621 420 641Q414 650 396 649H306Q298 645 300 624L307 607Z',
        fill:'#dfb7a3',shadow:'#72819c',bridgeWidth:21,
      },
    ],
  },
  'gpt-dragon':{
    width:2048,height:768,cellWidth:512,cellHeight:768,
    hand:[495,322],groundY:690,contact:[-13,-61],scale:59/368,
    arm:{
      palm:[500,315],palmTilt:9,wrist:[462,343],
      shoulder:[324,333],farShoulder:[349,334],lengths:[13.2,13.25],farLengths:[11.4,12.5],
      palmPath:'M455 327L472 275L495 268L511 303L499 358L466 360L461 339Z',
      fabric:['#fff9f5','#ebdce8','#c1aac5'],ink:'#614d6e',accent:'#f4c376',cuff:'#fff6ee'
    },
    bodyPath:'M0 0H512V260L436 265L403 317L348 321L348 369L357 397L453 421H512V461H355Q374 474 363 484Q344 476 332 485L314 502L306 523L342 535L321 551L315 559L301 566L301 571L284 579L273 579L268 589Q245 597 218 589L196 579L181 568L159 559L148 555L141 568L125 569L109 561Q99 556 100 540H0Z',
    legs:[
      {
        id:'back',hip:[262,482],knee:[153,600],ankle:[91,652],toe:[136,686],heel:[49,686],
        upperPath:'M151 540L184 550L212 570L188 591L161 612L139 630L100 602L121 572Z',
        lowerPath:'M105 590L148 618L155 634L135 653L116 653L103 672L63 654L65 632L71 619L74 608Z',
        footPath:'M67 629L107 647L112 655L136 660Q152 668 150 695L139 698H43L39 683L42 661Q48 647 61 637Z',
        fill:'#a78eaf',shadow:'#766580',bridgeWidth:27,
      },
      {
        id:'front',hip:[285,477],knee:[366,531],ankle:[351,650],toe:[413,687],heel:[330,686],
        upperPath:'M303 507L323 489Q341 471 357 477L386 501Q403 516 399 540L377 558L347 557L332 547L297 531Z',
        lowerPath:'M344 518L403 521L394 569L385 591L389 605L386 622L381 633L384 651L377 664L326 663L320 644L325 626L318 619L319 585L325 580L324 560Z',
        footPath:'M328 632L381 637L387 651L395 659L419 665Q431 675 428 698H323L319 684L320 658Z',
        fill:'#b397b5',shadow:'#77617e',bridgeWidth:29,
      },
    ],
  },
});

// Both anatomical legs need the same reach and shoe orientation to exchange places.
// These joints are concealed by the skirt; the source shoe is retained unchanged.
for(const[id,rig]of Object.entries(SKIN_RIGS)){
  const whale=id==='deepseek-whale',shoe=rig.legs[1];
  const footSource={ankle:[...shoe.ankle],toe:[...shoe.toe],heel:[...shoe.heel]};
  rig.gait={center:whale?250:268,stride:whale?30:32,lift:whale?4.5:5,style:whale?{thigh:20,knee:16,ankle:13,upper:'#e3bba8',upperFar:'#c49c91',lower:'#eee4dc',lowerFar:'#c8bfca',outline:'#55516b',shade:'#6f6179'}:{thigh:25,knee:22,ankle:18,upper:'#b397b5',upperFar:'#957e9d',lower:'#b397b5',lowerFar:'#957e9d',outline:'#5e4c6d',shade:'#715b7a'}};
  rig.legs.forEach((leg,index)=>{
    leg.hip=whale?[index?266:246,500]:[index?285:263,487];
    leg.lengths=whale?[82,82]:[105,105];
    leg.footSource=footSource;
  });
}

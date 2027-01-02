import {useEffect,useRef,useState} from "react";
import {Animated,AppState,PanResponder,Text,View} from "react-native";
import {completedSwipe} from "../../api/src/shared/availableTripPresentation.js";

type Props={label:string; disabled:boolean; begin:()=>boolean; end:(submit:boolean)=>void};
export default function SwipeAccept(props:Props){
  const latest=useRef(props);
  latest.current=props;
  const distance=useRef(0), dragging=useRef(false);
  const [offset]=useState(()=>new Animated.Value(0));
  const [pan]=useState(()=>{
    function stop(submit=false){
      if(!dragging.current)return;
      dragging.current=false;
      offset.setValue(0);
      latest.current.end(submit && AppState.currentState==="active");
    }
    const responder=PanResponder.create({
      onStartShouldSetPanResponder:e=>!latest.current.disabled && e.nativeEvent.touches.length===1 && distance.current>=80,
      onPanResponderGrant:()=>{dragging.current=latest.current.begin();},
      onPanResponderMove:(_,g)=>{
        if(!dragging.current)return;
        if(g.numberActiveTouches!==1 || Math.abs(g.dy)>=48){stop();return;}
        offset.setValue(Math.min(distance.current,Math.max(0,g.dx)));
      },
      onPanResponderStart:(_,g)=>{if(g.numberActiveTouches>1)stop();},
      onPanResponderTerminationRequest:()=>true,
      onPanResponderTerminate:()=>stop(),
      onPanResponderRelease:(_,g)=>stop(completedSwipe(g.dx,g.dy,distance.current)),
    });
    return {responder,stop};
  });
  useEffect(()=>{
    const sub=AppState.addEventListener("change",state=>{if(state!=="active")pan.stop();});
    return ()=>{sub.remove();pan.stop();};
  },[pan]);
  return <View onLayout={e=>{
      const travel=e.nativeEvent.layout.width-54;
      if(travel!==distance.current)pan.stop();
      distance.current=travel;
    }} style={{width:"100%",height:54,borderRadius:27,justifyContent:"center",backgroundColor:props.disabled?"#64748b":"#047857"}}>
    <Text style={{color:"white",fontWeight:"700",marginLeft:50,marginRight:8,textAlign:"center"}}>{props.label}</Text>
    <Animated.View {...pan.responder.panHandlers} accessibilityLabel={props.label}
      style={{position:"absolute",left:4,width:46,height:46,borderRadius:23,backgroundColor:"white",justifyContent:"center",alignItems:"center",transform:[{translateX:offset}]}}>
      <Text style={{fontWeight:"900",fontSize:23,color:props.disabled?"#64748b":"#047857"}}>{props.disabled?"–":"»"}</Text>
    </Animated.View>
  </View>;
}

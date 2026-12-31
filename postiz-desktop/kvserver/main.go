// A small in-memory, Redis-compatible server for Postiz Desktop.
//
// Postiz only keeps short-lived data in Redis (OAuth state, caches and rate
// limits) and uses a handful of commands, so the desktop app does not need a
// full Redis. It listens on the loopback interface only.
package main

import (
	"flag"
	"fmt"
	"io"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/alicebob/miniredis/v2"
)

func main() {
	port := flag.Int("port", 6379, "port on 127.0.0.1")
	flag.Parse()

	server := miniredis.NewMiniRedis()
	// read from the environment, a flag would show up in the process list
	if password := os.Getenv("KV_PASSWORD"); password != "" {
		server.RequireAuth(password)
	}
	if err := server.StartAddr(fmt.Sprintf("127.0.0.1:%d", *port)); err != nil {
		log.Fatal(err)
	}
	fmt.Println("ready")

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	// The desktop app holds the other end of stdin: when it ends, however it
	// ends, so does this
	go func() {
		_, _ = io.Copy(io.Discard, os.Stdin)
		stop <- os.Interrupt
	}()

	// miniredis only expires keys when it is told that time has passed
	last := time.Now()
	tick := time.NewTicker(250 * time.Millisecond)
	for {
		select {
		case <-stop:
			server.Close()
			return
		case <-tick.C:
			// wall clock: the monotonic one may stand still while the PC sleeps
			now := time.Now().Round(0)
			if elapsed := now.Sub(last.Round(0)); elapsed > 0 {
				server.FastForward(elapsed)
			}
			last = now
		}
	}
}
